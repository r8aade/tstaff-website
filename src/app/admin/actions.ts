"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { parseSchedule } from "@/lib/schedule";
import { getAgreement, isAnyAgreementKey } from "@/lib/agreements";
import crypto from "crypto";
import { sendWelcomeEmail } from "@/lib/email";
import { SETUP_LINK_DAYS, createSetupLink, siteUrl } from "@/lib/passwordToken";
import { requireRole } from "@/lib/session";
import { getOverheadClient } from "@/lib/overhead";
import { ensureOnboarding, saveDocument } from "@/lib/onboarding";
import { approveAndPost, findOverlap } from "@/lib/timeApproval";
import { MAX_CLIENT_FILE_BYTES, clientFileType } from "@/lib/clientFiles";
import {
  COMPANY_TIMEZONE,
  COUNTRY_TIMEZONES,
  calendarDate,
  fmtTime,
  fromLocalInput,
  minutesToHours,
  workedMinutes,
  ymdInTz
} from "@/lib/time";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

async function run(fn: () => Promise<string | void>): Promise<ActionResult> {
  try {
    const id = await fn();
    revalidatePath("/admin", "layout");
    return { ok: true, id: id || undefined };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong." };
  }
}

const admin = () => requireRole("ADMIN");
const cents = (dollars: number | string) => Math.round(Number(dollars) * 100);

// ---------- Employees ----------

export async function createEmployee(input: {
  name: string;
  email: string;
  password: string;
  title: string;
  country: string;
  timezone: string;
  phone: string;
  payRate: string;
  clientId?: string;
  startDate?: string;
}): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const email = input.email.toLowerCase().trim();
    const client = input.clientId ? await prisma.user.findUnique({ where: { id: input.clientId } }) : null;
    if (input.clientId && (!client || client.role !== "CLIENT")) throw new Error("Pick a client from the list.");
    if (!input.name.trim() || !email) throw new Error("Name and email are required.");
    if (input.password && input.password.length < 8) throw new Error("A temporary password needs at least 8 characters.");
    if (await prisma.user.findUnique({ where: { email } })) {
      throw new Error("Someone already uses that email.");
    }
    const timezone = input.timezone || COUNTRY_TIMEZONES[input.country] || "Asia/Manila";
    const user = await prisma.user.create({
      data: {
        email,
        name: input.name.trim(),
        passwordHash: await bcrypt.hash(input.password || randomPassword(), 10),
        role: "EMPLOYEE",
        timezone,
        employee: {
          create: {
            title: input.title.trim() || null,
            country: input.country || "PH",
            timezone,
            phone: input.phone.trim() || null,
            payRateCents: input.payRate ? cents(input.payRate) : 0,
            startDate: /^\d{4}-\d{2}-\d{2}$/.test(input.startDate ?? "")
              ? calendarDate(input.startDate!)
              : calendarDate(ymdInTz(new Date(), COMPANY_TIMEZONE))
          }
        }
      },
      include: { employee: true }
    });
    await ensureOnboarding(user.employee!.id);
    if (client) {
      await prisma.assignment.create({
        data: {
          employeeId: user.employee!.id,
          clientId: client.id,
          billRateCents: client.isInternal ? 0 : client.hourlyRateCents
        }
      });
    }
    await deliverWelcome(user.id).catch((e) => console.error("Welcome email failed:", e));
    return user.employee!.id;
  });
}

/** Checks a new login email and makes sure nobody else uses it. Returns it cleaned up. */
async function checkNewEmail(userId: string, raw: string): Promise<string> {
  const email = String(raw ?? "").toLowerCase().trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Error("Enter a valid email address.");
  const other = await prisma.user.findUnique({ where: { email } });
  if (other && other.id !== userId) throw new Error("Someone else already uses that email.");
  return email;
}

/** Change an admin's login email (e.g. a typo when the account was made). */
export async function updateAdminEmail(userId: string, email: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== "ADMIN") throw new Error("Admin not found.");
    const clean = await checkNewEmail(userId, email);
    await prisma.user.update({ where: { id: userId }, data: { email: clean } });
  });
}

export async function updateEmployee(
  id: string,
  input: {
    name: string;
    email: string;
    title: string;
    country: string;
    timezone: string;
    phone: string;
    payRate: string;
    status: string;
    startDate: string;
  }
): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const emp = await prisma.employee.findUnique({ where: { id } });
    if (!emp) throw new Error("Employee not found.");
    const email = await checkNewEmail(emp.userId, input.email);
    await prisma.employee.update({
      where: { id },
      data: {
        title: input.title.trim() || null,
        country: input.country,
        timezone: input.timezone,
        phone: input.phone.trim() || null,
        payRateCents: cents(input.payRate || 0),
        startDate: /^\d{4}-\d{2}-\d{2}$/.test(input.startDate) ? calendarDate(input.startDate) : emp.startDate,
        status: input.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
        // Setting an archived employee back to Active restores them from the archive.
        ...(emp.archivedAt && input.status !== "INACTIVE"
          ? { archivedAt: null, endDate: null, rollOffReason: null, rollOffNote: null, rehireEligible: null }
          : {}),
        user: { update: { name: input.name.trim(), email, timezone: input.timezone } }
      }
    });
  });
}

/** Vacation and sick balances copied from Gusto, so the app shows the same numbers. Blank = not tracked. */
export async function updateBalances(
  id: string,
  input: { vacationHours: string; sickHours: string; asOf: string }
): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const num = (v: string, label: string) => {
      if (v.trim() === "") return null;
      const n = Number(v);
      if (!isFinite(n) || n < 0 || n > 2000) throw new Error(`${label} must be a number of hours.`);
      return Math.round(n * 100) / 100;
    };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.asOf)) throw new Error("Pick the date the Gusto balance is from.");
    await prisma.employee.update({
      where: { id },
      data: {
        vacationHours: num(input.vacationHours, "Vacation"),
        sickHours: num(input.sickHours, "Sick"),
        balancesAsOf: calendarDate(input.asOf)
      }
    });
  });
}

export async function resetPassword(userId: string, password: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    if (password.length < 8) throw new Error("Use at least 8 characters.");
    await prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  });
}

// ---------- Assignments ----------

export async function addAssignment(employeeId: string, clientId: string, billRate: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const client = await prisma.user.findUnique({ where: { id: clientId } });
    if (!client || client.role !== "CLIENT") throw new Error("Pick a client.");
    const existing = await prisma.assignment.findFirst({ where: { employeeId, clientId, active: true } });
    if (existing) throw new Error("Already assigned to this client.");
    const emp = await prisma.employee.findUnique({ where: { id: employeeId }, select: { title: true } });
    const a = await prisma.assignment.create({
      data: {
        employeeId,
        clientId,
        role: emp?.title || null,
        billRateCents: client.isInternal ? 0 : billRate ? cents(billRate) : client.hourlyRateCents
      }
    });
    return a.id;
  });
}

/** Work schedule for an assignment, in the client's time. Blank everything to clear it. */
export async function setSchedule(id: string, days: number[], start: string, end: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    await prisma.assignment.update({ where: { id }, data: parseSchedule(days, start, end) });
  });
}

/** Role at this client and the tasks they own (one per line). Shown to the client. */
export async function setAssignmentRole(id: string, role: string, functions: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const lines = functions
      .split("\n")
      .map((l) => l.replace(/^[-*•\s]+/, "").trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 20);
    await prisma.assignment.update({
      where: { id },
      data: { role: role.trim().slice(0, 80) || null, functions: lines.length ? lines.join("\n") : null }
    });
  });
}

export async function endAssignment(id: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const open = await prisma.timeEntry.findFirst({ where: { assignmentId: id, status: "OPEN" } });
    if (open) throw new Error("This employee is clocked in for this client right now. Clock them out first.");
    await prisma.assignment.update({ where: { id }, data: { active: false, endDate: new Date() } });
  });
}

// ---------- Timesheets ----------

/** Approving posts the time to the client's billable hours at the assignment's bill rate. */
export async function approveEntries(ids: string[]): Promise<ActionResult> {
  return run(async () => {
    const me = await admin();
    const entries = await prisma.timeEntry.findMany({
      where: { id: { in: ids }, status: { in: ["SUBMITTED", "REJECTED"] }, clockOut: { not: null } },
      select: { id: true }
    });
    if (entries.length === 0) throw new Error("Nothing to approve.");
    for (const e of entries) {
      await prisma.$transaction((tx) => approveAndPost(tx, e.id, me.id));
    }
  });
}

/**
 * An employee's fix or missed-shift request. Approving applies the new times and approves the
 * shift (re-posting the client's billing line if it was already billed).
 */
async function applyAdjustment(id: string, approve: boolean, note: string, reviewerId: string): Promise<void> {
  const adj = await prisma.timeAdjustment.findUnique({ where: { id }, include: { timeEntry: true } });
  if (!adj || adj.status !== "PENDING") throw new Error("This request was already handled.");

  if (!approve) {
    await prisma.timeAdjustment.update({
      where: { id },
      data: { status: "REJECTED", adminNote: note.trim() || null, reviewedById: reviewerId, reviewedAt: new Date() }
    });
    return;
  }

  if (adj.timeEntryId && !adj.timeEntry) throw new Error("That shift no longer exists. Decline this request.");
  if (adj.timeEntry?.status === "OPEN") throw new Error("They are still clocked in on that shift. Clock them out first.");
  const overlap = await findOverlap(adj.employeeId, adj.clockIn, adj.clockOut, adj.timeEntryId);
  if (overlap) throw new Error("The new times overlap another shift of theirs. Fix that shift in Timesheets first.");

  await prisma.$transaction(async (tx) => {
    let entryId = adj.timeEntryId;
    if (entryId) {
      await tx.timeEntry.update({
        where: { id: entryId },
        data: { clockIn: adj.clockIn, clockOut: adj.clockOut, breakMinutes: adj.breakMinutes, breakStartedAt: null }
      });
    } else {
      const created = await tx.timeEntry.create({
        data: {
          employeeId: adj.employeeId,
          assignmentId: adj.assignmentId,
          clockIn: adj.clockIn,
          clockOut: adj.clockOut,
          breakMinutes: adj.breakMinutes,
          notes: `Missed shift: ${adj.reason}`.slice(0, 500),
          status: "SUBMITTED"
        }
      });
      entryId = created.id;
    }
    await approveAndPost(tx, entryId, reviewerId);
    await tx.timeAdjustment.update({
      where: { id },
      data: { status: "APPROVED", timeEntryId: entryId, adminNote: note.trim() || null, reviewedById: reviewerId, reviewedAt: new Date() }
    });
  });
}

/**
 * An employee's fix or missed-shift request. Approving applies the new times and approves the
 * shift (re-posting the client's billing line if it was already billed).
 */
export async function reviewAdjustment(id: string, approve: boolean, note: string): Promise<ActionResult> {
  return run(async () => {
    const me = await admin();
    await applyAdjustment(id, approve, note, me.id);
  });
}

/** Approve all / Decline all. Keeps going past ones that fail and reports them. */
export async function reviewAdjustments(ids: string[], approve: boolean): Promise<ActionResult> {
  return run(async () => {
    const me = await admin();
    const failed: string[] = [];
    for (const id of ids.slice(0, 200)) {
      try {
        await applyAdjustment(id, approve, "", me.id);
      } catch (e) {
        failed.push(e instanceof Error ? e.message : "failed");
      }
    }
    if (failed.length) {
      throw new Error(`${ids.length - failed.length} done, ${failed.length} need a look: ${Array.from(new Set(failed)).join(" ")}`);
    }
  });
}

export async function rejectEntry(id: string, note: string): Promise<ActionResult> {
  return run(async () => {
    const me = await admin();
    const e = await prisma.timeEntry.findUnique({ where: { id } });
    if (!e || e.status !== "SUBMITTED") throw new Error("Only entries waiting for review can be rejected.");
    await prisma.timeEntry.update({
      where: { id },
      data: { status: "REJECTED", adminNote: note.trim() || null, reviewedById: me.id, reviewedAt: new Date() }
    });
  });
}

/** Undo an approval: removes the billing line from the client and puts it back in review. */
export async function reopenEntry(id: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const e = await prisma.timeEntry.findUnique({ where: { id } });
    if (!e || e.status !== "APPROVED") throw new Error("Only approved entries can be reopened.");
    await prisma.$transaction(async (tx) => {
      await tx.timeEntry.update({
        where: { id },
        data: { status: "SUBMITTED", hoursEntryId: null, reviewedById: null, reviewedAt: null }
      });
      if (e.hoursEntryId) await tx.hoursEntry.delete({ where: { id: e.hoursEntryId } });
    });
  });
}

/** Admin edits use company time (what the admin sees on screen). */
export async function editEntry(
  id: string,
  input: { clockIn: string; clockOut: string; breakMinutes: string; notes: string }
): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const e = await prisma.timeEntry.findUnique({ where: { id } });
    if (!e) throw new Error("Entry not found.");
    if (e.status === "APPROVED") throw new Error("Reopen this entry before editing it.");
    const clockIn = fromLocalInput(input.clockIn, COMPANY_TIMEZONE);
    const clockOut = input.clockOut ? fromLocalInput(input.clockOut, COMPANY_TIMEZONE) : null;
    if (clockOut && clockOut <= clockIn) throw new Error("Clock out must be after clock in.");
    if (clockOut && clockOut > new Date()) throw new Error("Clock out can't be in the future.");
    const breakMinutes = Math.max(0, Math.round(Number(input.breakMinutes) || 0));

    await prisma.timeEntry.update({
      where: { id },
      data: {
        clockIn,
        clockOut,
        breakMinutes,
        breakStartedAt: clockOut ? null : e.breakStartedAt,
        notes: input.notes.trim() || null,
        status: clockOut ? (e.status === "OPEN" ? "SUBMITTED" : e.status) : "OPEN"
      }
    });
  });
}

/** For a forgotten clock-in. Times are in company time. Goes straight to review. */
export async function addManualEntry(input: {
  assignmentId: string;
  clockIn: string;
  clockOut: string;
  breakMinutes: string;
  notes: string;
}): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const a = await prisma.assignment.findUnique({ where: { id: input.assignmentId } });
    if (!a) throw new Error("Pick a client.");
    const clockIn = fromLocalInput(input.clockIn, COMPANY_TIMEZONE);
    const clockOut = fromLocalInput(input.clockOut, COMPANY_TIMEZONE);
    if (!(clockOut > clockIn)) throw new Error("Clock out must be after clock in.");
    const e = await prisma.timeEntry.create({
      data: {
        employeeId: a.employeeId,
        assignmentId: a.id,
        clockIn,
        clockOut,
        breakMinutes: Math.max(0, Math.round(Number(input.breakMinutes) || 0)),
        notes: input.notes.trim() || "Added by admin",
        status: "SUBMITTED"
      }
    });
    return e.id;
  });
}

// ---------- Time off ----------

export async function reviewTimeOff(id: string, approve: boolean): Promise<ActionResult> {
  return run(async () => {
    const me = await admin();
    const r = await prisma.timeOffRequest.findUnique({ where: { id } });
    if (!r || r.status !== "PENDING") throw new Error("This request was already handled.");
    await prisma.timeOffRequest.update({
      where: { id },
      data: { status: approve ? "APPROVED" : "DENIED", reviewedById: me.id, reviewedAt: new Date() }
    });
  });
}

// ---------- Admin users (e.g. Angela) ----------

export async function createAdmin(input: { name: string; email: string; password: string }): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const email = input.email.toLowerCase().trim();
    if (!input.name.trim() || !email) throw new Error("Name and email are required.");
    if (input.password && input.password.length < 8) throw new Error("A temporary password needs at least 8 characters.");
    if (await prisma.user.findUnique({ where: { email } })) throw new Error("Someone already uses that email.");
    const u = await prisma.user.create({
      data: {
        email,
        name: input.name.trim(),
        passwordHash: await bcrypt.hash(input.password || randomPassword(), 10),
        role: "ADMIN",
        timezone: COMPANY_TIMEZONE
      }
    });
    await deliverWelcome(u.id).catch((e) => console.error("Welcome email failed:", e));
    return u.id;
  });
}

// ---------- Overhead ----------

/** Assign an employee to internal Talnt work (not billed). */
export async function assignToOverhead(employeeId: string): Promise<ActionResult> {
  const overhead = await getOverheadClient();
  return addAssignment(employeeId, overhead.id, "0");
}

// ---------- Roll-off / archive ----------

export async function rollOffEmployee(
  id: string,
  input: { endDate: string; reason: string; note: string; rehire: string }
): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const emp = await prisma.employee.findUnique({ where: { id } });
    if (!emp) throw new Error("Employee not found.");
    if (await prisma.timeEntry.findFirst({ where: { employeeId: id, status: "OPEN" } })) {
      throw new Error("They are clocked in right now. Clock them out in Timesheets first.");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) throw new Error("Pick their last day.");
    if (!input.reason) throw new Error("Pick a reason.");
    const end = calendarDate(input.endDate);
    await prisma.$transaction([
      prisma.assignment.updateMany({ where: { employeeId: id, active: true }, data: { active: false, endDate: end } }),
      prisma.timeOffRequest.updateMany({ where: { employeeId: id, status: "PENDING" }, data: { status: "CANCELLED" } }),
      prisma.employee.update({
        where: { id },
        data: {
          status: "INACTIVE",
          endDate: end,
          rollOffReason: input.reason,
          rollOffNote: input.note.trim() || null,
          rehireEligible: input.rehire === "yes" ? true : input.rehire === "no" ? false : null,
          archivedAt: new Date()
        }
      })
    ]);
  });
}

/** Bring someone back from the archive. History stays; they need a new client assignment. */
export async function restoreEmployee(id: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    await prisma.employee.update({
      where: { id },
      data: {
        status: "ACTIVE",
        archivedAt: null,
        endDate: null,
        rollOffReason: null,
        rollOffNote: null,
        rehireEligible: null,
        startDate: new Date()
      }
    });
  });
}

// ---------- Onboarding ----------

export async function setOnboardingItem(id: string, done: boolean): Promise<ActionResult> {
  return run(async () => {
    const me = await admin();
    await prisma.onboardingItem.update({
      where: { id },
      data: done ? { completedAt: new Date(), completedById: me.id } : { completedAt: null, completedById: null }
    });
  });
}

export async function addOnboardingItem(employeeId: string, label: string, needsDocument: boolean): Promise<ActionResult> {
  return run(async () => {
    await admin();
    if (!label.trim()) throw new Error("Type what needs to be done.");
    const last = await prisma.onboardingItem.findFirst({ where: { employeeId }, orderBy: { sortOrder: "desc" } });
    await prisma.onboardingItem.create({
      data: { employeeId, label: label.trim().slice(0, 200), needsDocument, sortOrder: (last?.sortOrder ?? 0) + 1 }
    });
  });
}

export async function removeOnboardingItem(id: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    // Any files attached stay on the profile (the link is cleared, not the file).
    await prisma.onboardingItem.delete({ where: { id } });
  });
}

/** Admin upload. Uploading for a checklist step also checks it off. */
export async function uploadEmployeeDocument(formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await admin();
    const employeeId = String(formData.get("employeeId") ?? "");
    const itemId = String(formData.get("itemId") ?? "") || null;
    if (!(await prisma.employee.findUnique({ where: { id: employeeId } }))) throw new Error("Employee not found.");
    const doc = await saveDocument({
      employeeId,
      onboardingItemId: itemId,
      file: formData.get("file") as File,
      uploadedById: me.id
    });
    if (itemId) {
      await prisma.onboardingItem.update({
        where: { id: itemId },
        data: { completedAt: new Date(), completedById: me.id }
      });
    }
    return doc.id;
  });
}

export async function deleteEmployeeDocument(id: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    await prisma.employeeDocument.delete({ where: { id } });
  });
}

// ---------- Client onboarding forms ----------

const INTAKE_STATUSES = ["NEW", "REVIEWED", "CONVERTED", "CLOSED"] as const;

export async function updateIntake(id: string, input: { status: string; adminNote: string }): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const status = INTAKE_STATUSES.find((s) => s === input.status);
    if (!status) throw new Error("Pick a status.");
    await prisma.clientIntake.update({
      where: { id },
      data: { status, adminNote: input.adminNote.trim().slice(0, 3000) || null }
    });
  });
}

/** Quote requests from the contact form share the onboarding form's statuses. */
export async function updateLead(id: string, input: { status: string; adminNote: string }): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const status = INTAKE_STATUSES.find((s) => s === input.status);
    if (!status) throw new Error("Pick a status.");
    await prisma.lead.update({
      where: { id },
      data: { status, adminNote: input.adminNote.trim().slice(0, 3000) || null }
    });
  });
}

// ---------- Agreements ----------

/** Save new agreement text. Each change becomes a new version; people who signed an older
 *  version keep their signed copy and are asked to sign the new one. */
export async function saveAgreement(key: string, title: string, body: string): Promise<ActionResult> {
  return run(async () => {
    await requireRole("ADMIN");
    if (!isAnyAgreementKey(key)) throw new Error("Agreement not found.");
    const t = title.trim();
    const b = body.replace(/\r\n/g, "\n").trim();
    if (!t) throw new Error("Give the agreement a title.");
    if (b.length < 50) throw new Error("The agreement text is too short.");
    if (b.length > 50000) throw new Error("The agreement text is too long.");
    const current = await getAgreement(key);
    if (current.title === t && current.body === b) return;
    await prisma.agreementTemplate.upsert({
      where: { key },
      create: { key, title: t, body: b, version: current.version + 1 },
      update: { title: t, body: b, version: current.version + 1 }
    });
  });
}

// ---------- Welcome emails ----------

/** A long random password nobody knows, used when the person will set their own from the email. */
function randomPassword() {
  return crypto.randomBytes(24).toString("base64url");
}

/** Emails an employee or admin a one-time link to set their password, from hire@talntstaffing.com. */
async function deliverWelcome(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.isInternal || (user.role !== "EMPLOYEE" && user.role !== "ADMIN")) throw new Error("Person not found.");
  const link = await createSetupLink(user.id);
  await sendWelcomeEmail({
    to: user.email,
    name: user.name,
    role: user.role,
    setupLink: link,
    siteUrl: siteUrl(),
    linkDays: SETUP_LINK_DAYS
  });
  await prisma.user.update({ where: { id: user.id }, data: { welcomeSentAt: new Date() } });
}

/** "Send welcome email" button: sends (or re-sends) the set-your-password email.
 *  A new email makes any older link stop working. */
export async function sendWelcome(userId: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    await deliverWelcome(userId);
  });
}

// ---------- Client files, notices and days off ----------

async function clientOrThrow(clientId: string) {
  const c = await prisma.user.findUnique({ where: { id: clientId } });
  if (!c || c.role !== "CLIENT") throw new Error("Client not found.");
  return c;
}

/** Upload a client document/schedule, or post a text-only notice (no file). */
export async function addClientFile(formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await admin();
    const clientId = String(formData.get("clientId") ?? "");
    await clientOrThrow(clientId);
    const kindRaw = String(formData.get("kind") ?? "DOCUMENT");
    const kind = (["DOCUMENT", "NOTICE", "SCHEDULE"] as const).find((k) => k === kindRaw) ?? "DOCUMENT";
    const note = String(formData.get("note") ?? "").trim().slice(0, 5000) || null;
    const file = formData.get("file");
    const hasFile = file instanceof File && file.size > 0;
    const title = String(formData.get("title") ?? "").trim().slice(0, 200) || (hasFile ? (file as File).name : "");
    if (!title) throw new Error("Add a title.");
    if (!hasFile && !note) throw new Error("Choose a file or write the notice.");

    let fileData: { fileName: string; mimeType: string; size: number; data: Buffer } | null = null;
    if (hasFile) {
      const f = file as File;
      const mimeType = clientFileType(f.name, f.type);
      if (!mimeType) throw new Error("Upload a PDF, photo, Word, Excel, PowerPoint, CSV or text file.");
      if (f.size > MAX_CLIENT_FILE_BYTES) throw new Error("That file is over 4 MB.");
      fileData = {
        fileName: (f.name || "file").replace(/[^\w.\- ()]/g, "_").slice(0, 120),
        mimeType,
        size: f.size,
        data: Buffer.from(await f.arrayBuffer())
      };
    }
    const row = await prisma.clientFile.create({
      data: { clientId, kind, title, note, uploadedById: me.id, ...(fileData ?? {}) },
      select: { id: true }
    });
    return row.id;
  });
}

export async function deleteClientFile(id: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    await prisma.clientFile.delete({ where: { id } });
  });
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;

export async function addClientDayOff(input: {
  clientId: string;
  startDate: string;
  endDate: string;
  label: string;
  person: string;
}): Promise<ActionResult> {
  return run(async () => {
    await admin();
    await clientOrThrow(input.clientId);
    const start = input.startDate;
    const end = input.endDate || start;
    if (!YMD.test(start) || !YMD.test(end)) throw new Error("Pick the dates.");
    if (end < start) throw new Error("The end date is before the start date.");
    const label = input.label.trim().slice(0, 120);
    if (!label) throw new Error("Say what it is, like Thanksgiving or Vacation.");
    const row = await prisma.clientDayOff.create({
      data: {
        clientId: input.clientId,
        startDate: start,
        endDate: end,
        label,
        person: input.person.trim().slice(0, 120) || null
      },
      select: { id: true }
    });
    return row.id;
  });
}

export async function deleteClientDayOff(id: string): Promise<ActionResult> {
  return run(async () => {
    await admin();
    await prisma.clientDayOff.delete({ where: { id } });
  });
}

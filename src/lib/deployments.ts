// "Who is deployed where": every client with the people assigned to them, their role, what
// they do, schedule, live status and hours. Feeds the admin Clients page and the client's own
// dashboard (the client view leaves out pay rates and margin).
import { prisma } from "@/lib/prisma";
import { getClientSummary } from "@/lib/billing";
import { addDays, weekStart } from "@/lib/hours";
import { scheduleOf, scheduleText, DAY_LABELS } from "@/lib/schedule";
import { calendarDate, fmtCalendarDate, fmtTime, fromLocalInput, tzAbbr, workedMinutes, ymdInTz } from "@/lib/time";

export type PersonStatus = "working" | "break" | "off" | "timeoff";

export type PersonRow = {
  assignmentId: string;
  employeeId: string;
  name: string;
  initials: string;
  role: string;
  functions: string[];
  schedule: string | null;
  schedHoursPerWeek: number | null;
  since: string;
  status: PersonStatus;
  statusText: string;
  todayMins: number;
  weekMins: number;
  monthMins: number;
  last7: { label: string; mins: number }[];
  billRateCents: number;
  estMonthlyCents: number;
  timeOff: string[];
  // Admin only
  payRateCents?: number;
  email?: string;
  country?: string;
};

export type ClientRow = {
  id: string;
  name: string;
  company: string | null;
  email: string;
  tz: string;
  tzAbbr: string;
  people: PersonRow[];
  roles: string[];
  workingNow: number;
  weekMins: number;
  monthMins: number;
  estMonthlyCents: number;
  balanceDueCents: number;
  createdAt: string;
};

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Scheduled hours a week from stored schedule fields; null when there is no schedule. */
function weeklyHours(a: { schedDays: string | null; schedStart: string | null; schedEnd: string | null }): number | null {
  const s = scheduleOf(a, "UTC");
  if (!s) return null;
  const [sh, sm] = s.start.split(":").map(Number);
  const [eh, em] = s.end.split(":").map(Number);
  let mins = eh * 60 + em - (sh * 60 + sm);
  if (mins <= 0) mins += 24 * 60; // ends next day
  return Math.round(((mins * s.days.length) / 60) * 10) / 10;
}

export async function getDeployments(opts: { clientId?: string; admin: boolean; now?: Date }): Promise<ClientRow[]> {
  const now = opts.now ?? new Date();
  const clients = await prisma.user.findMany({
    where: opts.clientId ? { id: opts.clientId, role: "CLIENT" } : { role: "CLIENT", isInternal: false },
    orderBy: [{ companyName: "asc" }, { name: "asc" }]
  });
  if (clients.length === 0) return [];

  // Load every shift since the earliest window any client needs (month start or 7 days back,
  // in the furthest-west zone): a 40-day look-back covers it.
  const since = new Date(now.getTime() - 40 * 86400000);
  const assignments = await prisma.assignment.findMany({
    where: { clientId: { in: clients.map((c) => c.id) }, active: true, employee: { archivedAt: null } },
    include: {
      employee: {
        include: {
          user: true,
          timeOff: {
            where: { status: "APPROVED", endDate: { gte: calendarDate(ymdInTz(now, "UTC")) } },
            orderBy: { startDate: "asc" },
            take: 3
          }
        }
      },
      timeEntries: { where: { clockIn: { gte: since }, status: { not: "REJECTED" } }, orderBy: { clockIn: "desc" } }
    },
    orderBy: { startDate: "asc" }
  });

  const balances = new Map(
    await Promise.all(clients.map(async (c) => [c.id, (await getClientSummary(c.id)).balanceDueCents] as const))
  );

  return clients.map((c) => {
    const tz = c.timezone;
    const today = ymdInTz(now, tz);
    const weekFrom = fromLocalInput(`${weekStart(today)}T00:00`, tz);
    const monthFrom = fromLocalInput(`${today.slice(0, 8)}01T00:00`, tz);
    const last7Days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

    const people: PersonRow[] = assignments
      .filter((a) => a.clientId === c.id)
      .map((a) => {
        const e = a.employee;
        const name = e.user.name;
        const mins = (from: Date) =>
          a.timeEntries.filter((t) => t.clockIn >= from).reduce((s, t) => s + workedMinutes(t, now), 0);
        const byDay = new Map<string, number>();
        for (const t of a.timeEntries) {
          const d = ymdInTz(t.clockIn, tz);
          byDay.set(d, (byDay.get(d) ?? 0) + workedMinutes(t, now));
        }
        const open = a.timeEntries.find((t) => t.status === "OPEN");
        const offToday = e.timeOff.some((r) => {
          const d = calendarDate(today);
          return r.startDate <= d && r.endDate >= d;
        });
        const status: PersonStatus = open ? (open.breakStartedAt ? "break" : "working") : offToday ? "timeoff" : "off";
        const statusText =
          status === "working"
            ? `Working since ${fmtTime(open!.clockIn, tz)}`
            : status === "break"
              ? "On break"
              : status === "timeoff"
                ? "Time off today"
                : "Off";
        const sched = scheduleOf(a, tz);
        const hpw = weeklyHours(a);
        const row: PersonRow = {
          assignmentId: a.id,
          employeeId: e.id,
          name,
          initials: initialsOf(name),
          role: a.role || e.title || "Team member",
          functions: (a.functions ?? "")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          schedule: sched ? scheduleText(sched) : null,
          schedHoursPerWeek: hpw,
          since: fmtCalendarDate(calendarDate(ymdInTz(a.startDate, tz))),
          status,
          statusText,
          todayMins: byDay.get(today) ?? 0,
          weekMins: mins(weekFrom),
          monthMins: mins(monthFrom),
          last7: last7Days.map((d) => ({ label: DAY_LABELS[new Date(`${d}T00:00:00Z`).getUTCDay()], mins: byDay.get(d) ?? 0 })),
          billRateCents: a.billRateCents,
          estMonthlyCents: Math.round(((hpw ?? 40) * a.billRateCents * 52) / 12),
          timeOff: e.timeOff.map((r) =>
            r.startDate.getTime() === r.endDate.getTime()
              ? fmtCalendarDate(r.startDate)
              : `${fmtCalendarDate(r.startDate)} – ${fmtCalendarDate(r.endDate)}`
          )
        };
        if (opts.admin) {
          row.payRateCents = e.payRateCents;
          row.email = e.user.email;
          row.country = e.country;
        }
        return row;
      });

    return {
      id: c.id,
      name: c.name,
      company: c.companyName,
      email: c.email,
      tz,
      tzAbbr: tzAbbr(tz, now),
      people,
      roles: Array.from(new Set(people.map((p) => p.role))),
      workingNow: people.filter((p) => p.status === "working" || p.status === "break").length,
      weekMins: people.reduce((s, p) => s + p.weekMins, 0),
      monthMins: people.reduce((s, p) => s + p.monthMins, 0),
      estMonthlyCents: people.reduce((s, p) => s + p.estMonthlyCents, 0),
      balanceDueCents: balances.get(c.id) ?? 0,
      createdAt: c.createdAt.toISOString()
    };
  });
}

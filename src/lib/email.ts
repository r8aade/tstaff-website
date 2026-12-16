import { siteUrl } from "@/lib/passwordToken";

// ---------- Lead alert emails (quote form + onboarding form) ----------
// Both go to hire@ (or LEAD_NOTIFICATION_EMAIL) through Resend, in one shared layout:
// who it is, what it's worth, one-tap Call / Reply / HubSpot buttons, then the details.

const FREE_MAIL = /@(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|me|mac|proton|protonmail|gmx|mail|zoho|yandex)\./i;

const money = (n: number) => `$${n.toLocaleString("en-US")}`;

/** $10–25/hr × 40 hrs × 52 weeks ÷ 12, per person, rounded to $100. */
function monthlyValue(people: number) {
  const p = Math.max(1, Math.min(50, people || 1));
  const low = Math.round((p * 10 * 40 * 52) / 12 / 100) * 100;
  const high = Math.round((p * 25 * 40 * 52) / 12 / 100) * 100;
  return `${money(low)}–${money(high)}/month`;
}

function emailNote(address: string) {
  const domain = address.split("@")[1] ?? "";
  return FREE_MAIL.test(address) ? "personal email: check the business is real" : `work email (${domain})`;
}

function receivedCT() {
  const t = new Date().toLocaleString("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
  return `${t} CT`;
}

const cleanSource = (line?: string) => (line ?? "Source: direct or organic (no ad tracking)").replace(/^Source:\s*/, "");

function replyLink(to: string, name: string, about: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return `mailto:${to}?subject=${encodeURIComponent("Your Talnt Staffing request")}&body=${encodeURIComponent(
    `Hi ${first},\n\nThanks for reaching out about ${about}. Do you have 15 minutes this week to talk through the role?\n\n`
  )}`;
}

type AlertLayout = {
  tag: string;
  tagColor: string;
  title: string;
  subtitle: string; // plain text; "**x**" is not parsed, value is bolded separately
  value: string;
  buttons: { href: string; label: string; primary?: boolean }[];
  quoteLabel: string;
  quote: string;
  /** Extra sections shown under the quote, e.g. one block per role. */
  blocks?: { title: string; lines: string[] }[];
  rows: [string, string][];
  footer: string;
  warning?: string;
};

function alertHtml(a: AlertLayout) {
  const btn = (b: AlertLayout["buttons"][number]) =>
    `<a href="${esc(b.href)}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 18px;border-radius:999px;font:600 14px/1 Arial,sans-serif;text-decoration:none;${
      b.primary ? "background:#c15b2b;color:#ffffff" : "background:#ffffff;color:#16150f;border:1px solid #d8d2c4"
    }">${esc(b.label)}</a>`;
  const label = (t: string) =>
    `<div style="font:700 11px/1 Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#8a8471;margin-bottom:6px">${esc(t)}</div>`;

  return `<!doctype html><html><body style="margin:0;background:#f3efe7;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#16150f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e9e3d6">
<tr><td style="background:#16150f;padding:18px 24px;color:#ffffff;font:700 13px/1 Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase">
<span style="color:${a.tagColor}">&#9679; ${esc(a.tag)}</span> &nbsp;&middot;&nbsp; Talnt Staffing website</td></tr>
<tr><td style="padding:24px 24px 8px">
<div style="font:800 24px/1.2 Arial,sans-serif">${esc(a.title)}</div>
<div style="font:15px/1.5 Arial,sans-serif;color:#5c5848;margin-top:4px">${esc(a.subtitle)} &nbsp;&middot;&nbsp; <b style="color:#16150f">${esc(a.value)}</b></div>
</td></tr>
<tr><td style="padding:16px 24px 8px">${a.buttons.map(btn).join("")}</td></tr>
<tr><td style="padding:8px 24px 0">
<div style="background:#faf8f4;border-left:4px solid #c15b2b;border-radius:8px;padding:14px 16px;font:15px/1.5 Arial,sans-serif">
${label(a.quoteLabel)}${esc(a.quote).replace(/\n/g, "<br>")}</div>
</td></tr>
${(a.blocks ?? [])
  .map(
    (b) => `<tr><td style="padding:12px 24px 0">
<div style="border:1px solid #f0ebe1;border-radius:8px;padding:14px 16px;font:14px/1.5 Arial,sans-serif">
<div style="font:700 15px/1.3 Arial,sans-serif;margin-bottom:6px">${esc(b.title)}</div>
${b.lines.map((l) => `<div style="color:#5c5848">${esc(l)}</div>`).join("")}</div></td></tr>`
  )
  .join("")}
<tr><td style="padding:16px 24px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font:14px/1.45 Arial,sans-serif">
${a.rows
  .map(
    ([k, v]) =>
      `<tr><td style="padding:7px 0;border-bottom:1px solid #f0ebe1;color:#8a8471;width:130px;vertical-align:top">${esc(k)}</td><td style="padding:7px 0;border-bottom:1px solid #f0ebe1">${esc(v)}</td></tr>`
  )
  .join("")}
</table></td></tr>
<tr><td style="padding:12px 24px 24px;font:13px/1.5 Arial,sans-serif;color:#5c5848">
<b style="color:#16150f">Next:</b> ${esc(a.footer)}
${a.warning ? `<br><b style="color:#b42318">${esc(a.warning)}</b>` : ""}
</td></tr></table></body></html>`;
}

/** Sends through Resend, retrying once on a rate limit or server error.
 *  Returns the Resend email id; throws with Resend's own error text otherwise. */
async function sendViaResend(payload: Record<string, unknown>): Promise<string | undefined> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is not set");
  let lastError = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      return data?.id as string | undefined;
    }
    lastError = `Resend ${res.status}: ${(await res.text()).slice(0, 500)}`;
    if (res.status !== 429 && res.status < 500) break;
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(lastError);
}

const ALERT_FROM = "Talnt Staffing Website <notifications@talntstaffing.com>";
const alertTo = () => process.env.LEAD_NOTIFICATION_EMAIL ?? "hire@talntstaffing.com";

type LeadNotification = {
  name: string;
  phone: string;
  email: string;
  businessType: string;
  hoursPerWeek: string;
  timezone: string;
  resourcesNeeded: string;
  /** What the person typed in "Anything else we should know?" */
  notes?: string;
  /** e.g. "Source: facebook / paid_social / ... · landed on /contact" */
  sourceLine?: string;
  hubspotUrl?: string;
  /** true when this email was already a HubSpot contact before this request */
  returning?: boolean;
};

export async function sendLeadNotification(lead: LeadNotification) {
  if (!process.env.RESEND_API_KEY) return;
  const people = parseInt(lead.resourcesNeeded, 10) || 1;
  const value = monthlyValue(people);
  const tag = lead.returning ? "Returning lead" : "New lead";
  const hires = people === 1 ? "a full-time hire" : `${people} full-time hires`;

  const rows: [string, string][] = [
    ["Name", lead.name],
    ["Email", `${lead.email} · ${emailNote(lead.email)}`],
    ["Phone", lead.phone],
    ["Business", lead.businessType],
    ["People needed", `${lead.resourcesNeeded} · ${lead.hoursPerWeek}`],
    ["Their timezone", lead.timezone],
    ["Est. value", `${value} at $10–25/hr`],
    ["Came from", cleanSource(lead.sourceLine)],
    ["Received", receivedCT()]
  ];

  const text = [
    `${tag.toUpperCase()}: ${lead.name} (${lead.businessType})`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `What they said: ${lead.notes?.trim() || "(nothing extra)"}`,
    "",
    `Call: ${lead.phone}`,
    `Reply: hit reply (goes to ${lead.email})`,
    lead.hubspotUrl ? `HubSpot: ${lead.hubspotUrl}` : "HubSpot: sync failed, add them by hand",
    "",
    "Next: reply within one business day and book the 15-minute call."
  ].join("\n");

  const html = alertHtml({
    tag,
    tagColor: lead.returning ? "#ffd23f" : "#e07a45",
    title: lead.name,
    subtitle: `${lead.businessType} · needs ${lead.resourcesNeeded} full-time`,
    value,
    buttons: [
      { href: `tel:${lead.phone.replace(/[^\d+]/g, "")}`, label: `Call ${lead.phone}`, primary: true },
      { href: replyLink(lead.email, lead.name, hires), label: "Reply by email" },
      ...(lead.hubspotUrl ? [{ href: lead.hubspotUrl, label: "Open in HubSpot" }] : [])
    ],
    quoteLabel: "What they said",
    quote: lead.notes?.trim() || "Nothing extra. Ask about the role, tools and hours on the call.",
    rows,
    footer: `reply within one business day and book the 15-minute call. Hitting reply goes straight to ${lead.email}.`,
    warning: lead.hubspotUrl ? undefined : "HubSpot sync failed: add this contact by hand."
  });

  await sendViaResend({
    from: ALERT_FROM,
    to: [alertTo()],
    reply_to: lead.email,
    subject: `${tag}: ${lead.name} · ${lead.resourcesNeeded} × ${lead.businessType} · ${value}`,
    text,
    html
  });
}

type IntakeAlertRole = {
  roleLabel: string;
  headcount: number;
  hoursPerWeek: number;
  level: string;
  shift: string;
  skills: string[];
  otherSkills: string;
  notes: string;
};

export async function sendIntakeNotification(i: {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  website?: string | null;
  industry: string;
  timezone: string;
  startDate: string | null;
  roles: IntakeAlertRole[];
  setup: { label: string; value: string }[];
  notes?: string | null;
  heardFrom?: string | null;
  sourceLine?: string;
  hubspotUrl?: string;
  returning?: boolean;
}): Promise<string | undefined> {
  if (!process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set");
  const people = i.roles.reduce((n, r) => n + r.headcount, 0);
  const value = monthlyValue(people);
  const adminUrl = `${siteUrl()}/admin/intakes/${i.id}`;
  const tag = i.returning ? "Onboarding form · returning" : "Onboarding form";
  const roleNames = i.roles.map((r) => (r.headcount > 1 ? `${r.headcount} × ${r.roleLabel}` : r.roleLabel)).join(", ");
  const hot = i.startDate === "As soon as possible" || i.startDate === "Within 2 weeks";

  const blocks = i.roles.map((r) => ({
    title: `${r.headcount} × ${r.roleLabel}`,
    lines: [
      `${r.level} · ${r.hoursPerWeek} hrs/week · ${r.shift}`,
      ...(r.skills.length || r.otherSkills ? [`Skills: ${[...r.skills, r.otherSkills].filter(Boolean).join(", ")}`] : []),
      ...(r.notes ? [`Day to day: ${r.notes}`] : [])
    ]
  }));

  const rows: [string, string][] = [
    ["Company", i.companyName],
    ["Contact", i.contactName],
    ["Email", `${i.email} · ${emailNote(i.email)}`],
    ["Phone", i.phone],
    ...(i.website ? ([["Website", i.website]] as [string, string][]) : []),
    ["Industry", i.industry],
    ["Their timezone", i.timezone],
    ["Wants to start", `${i.startDate ?? "Not given"}${hot ? "  (hot)" : ""}`],
    ["Est. value", `${value} at $10–25/hr`],
    ...i.setup.map(({ label, value: v }) => [label.replace(/\?$/, ""), v] as [string, string]),
    ["Heard about us", i.heardFrom || "Not given"],
    ["Came from", cleanSource(i.sourceLine)],
    ["Received", receivedCT()]
  ];

  const text = [
    `${tag.toUpperCase()}: ${i.companyName} (${i.contactName})`,
    "",
    "Roles:",
    ...blocks.flatMap((b) => [`- ${b.title}`, ...b.lines.map((l) => `    ${l}`)]),
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `What they said: ${i.notes?.trim() || "(nothing extra)"}`,
    "",
    `Call: ${i.phone}`,
    `Reply: hit reply (goes to ${i.email})`,
    `Full form: ${adminUrl}`,
    i.hubspotUrl ? `HubSpot: ${i.hubspotUrl}` : "HubSpot: sync failed, add them by hand",
    "",
    "Next: reply within one business day and start matching candidates."
  ].join("\n");

  const html = alertHtml({
    tag,
    tagColor: hot ? "#ffd23f" : "#e07a45",
    title: i.companyName,
    subtitle: `${i.contactName} · ${i.industry} · ${roleNames}`,
    value,
    buttons: [
      { href: `tel:${i.phone.replace(/[^\d+]/g, "")}`, label: `Call ${i.phone}`, primary: true },
      { href: replyLink(i.email, i.contactName, roleNames), label: "Reply by email" },
      { href: adminUrl, label: "Full form" },
      ...(i.hubspotUrl ? [{ href: i.hubspotUrl, label: "Open in HubSpot" }] : [])
    ],
    quoteLabel: "What they said",
    quote: i.notes?.trim() || "Nothing extra. The roles and setup below are what they picked.",
    blocks,
    rows,
    footer: `reply within one business day and start matching candidates. Hitting reply goes straight to ${i.email}.`,
    warning: i.hubspotUrl ? undefined : "HubSpot sync failed: add this contact by hand."
  });

  return sendViaResend({
    from: ALERT_FROM,
    to: [alertTo()],
    reply_to: i.email,
    subject: `${tag}: ${i.companyName} · ${roleNames} · ${value}${hot ? ` · starts ${i.startDate!.toLowerCase()}` : ""}`,
    text,
    html
  });
}

// ---------- Welcome email ----------

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Sends the "welcome, set your password" email from hire@talntstaffing.com.
 *  Throws with a plain-English reason if it can't be sent. */
export async function sendWelcomeEmail(opts: {
  to: string;
  name: string;
  role: "EMPLOYEE" | "ADMIN";
  setupLink: string;
  siteUrl: string;
  linkDays: number;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("Email isn't set up on this site (no RESEND_API_KEY).");
  const from = process.env.WELCOME_EMAIL_FROM ?? "Talnt Staffing <hire@talntstaffing.com>";
  const first = opts.name.trim().split(/\s+/)[0] || "there";
  const isEmp = opts.role === "EMPLOYEE";
  const signIn = `${opts.siteUrl}${isEmp ? "/app" : "/login"}`;

  const steps = isEmp
    ? [
        "Set your password with the button below.",
        `On your phone, open ${signIn} and sign in. Add it to your home screen so it opens like an app.`,
        "Go to Getting started and sign your contractor agreement and NDA.",
        "Use the app to clock in and out, take breaks, and request time off."
      ]
    : ["Set your password with the button below.", `Sign in at ${signIn} to manage employees, timesheets, and time off.`];

  const text = [
    `Hi ${first},`,
    "",
    isEmp ? "Welcome to Talnt Staffing! Your Talnt Team account is ready." : "You've been added as an admin on Talnt Staffing.",
    "",
    ...steps.map((s, i) => `${i + 1}. ${s}`),
    "",
    `Set your password: ${opts.setupLink}`,
    `This link works once and expires in ${opts.linkDays} days.`,
    "",
    `Your login email: ${opts.to}`,
    "",
    "Questions? Just reply to this email.",
    "",
    "Talnt Staffing",
    "hire@talntstaffing.com"
  ].join("\n");

  const html = `<!doctype html><html><body style="margin:0;background:#f7f5f0;font-family:Arial,Helvetica,sans-serif;color:#1a1a1f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5f0;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;border:1px solid #e7e5e0">
<tr><td style="padding:24px 28px 8px"><img src="${opts.siteUrl}/app-icons/icon-192.png" width="40" height="40" alt="" style="vertical-align:middle;border-radius:8px">
<span style="font-size:20px;font-weight:bold;vertical-align:middle;margin-left:8px">Talnt</span><span style="font-size:20px;color:#c15b2b;vertical-align:middle;margin-left:3px">Staffing</span></td></tr>
<tr><td style="padding:8px 28px 0;font-size:15px;line-height:1.55">
<p style="margin:12px 0">Hi ${esc(first)},</p>
<p style="margin:12px 0">${isEmp ? "Welcome to Talnt Staffing! Your Talnt Team account is ready." : "You&#39;ve been added as an admin on Talnt Staffing."}</p>
<ol style="margin:12px 0;padding-left:20px">${steps.map((s) => `<li style="margin:6px 0">${esc(s)}</li>`).join("")}</ol>
</td></tr>
<tr><td align="center" style="padding:16px 28px">
<a href="${esc(opts.setupLink)}" style="display:inline-block;background:#c15b2b;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 28px;border-radius:12px">Set your password</a>
<p style="margin:10px 0 0;font-size:12px;color:#6b6b73">This link works once and expires in ${opts.linkDays} days.</p></td></tr>
<tr><td style="padding:0 28px 24px;font-size:14px;line-height:1.55;color:#3a3a42">
<p style="margin:12px 0">Your login email: <strong>${esc(opts.to)}</strong></p>
<p style="margin:12px 0">Questions? Just reply to this email.</p>
<p style="margin:12px 0">Talnt Staffing<br><a href="mailto:hire@talntstaffing.com" style="color:#c15b2b">hire@talntstaffing.com</a></p>
</td></tr></table></td></tr></table></body></html>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [opts.to],
      reply_to: "hire@talntstaffing.com",
      subject: isEmp ? "Welcome to Talnt Staffing: set up your login" : "Your Talnt Staffing admin login",
      text,
      html
    })
  });
  if (!res.ok) throw new Error(`The email service refused it (${res.status}). ${(await res.text()).slice(0, 200)}`);
}

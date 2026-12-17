import { TIMEZONE_OPTIONS } from "@/lib/time";

// A person at the client that our staff will work with.
export type ClientTeamMember = {
  name: string;
  title: string;
  email: string;
  phone: string;
  timezone: string;
  notes: string;
};

export type ClientProfileInput = {
  name?: string;
  email?: string;
  contactTitle?: string;
  contactPhone?: string;
  companyName?: string;
  companyAddress?: string;
  companyPhone?: string;
  timezone?: string;
  multiTimezone?: boolean;
  clientTeam?: unknown;
};

const VALID_TZ = new Set(TIMEZONE_OPTIONS.map((t) => t.value));
const clean = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const orNull = (v: unknown, max = 300) => clean(v, max) || null;

export function parseClientTeam(raw: unknown, fallbackTz: string): ClientTeamMember[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 50)
    .map((m) => {
      const r = (m ?? {}) as Record<string, unknown>;
      const tz = clean(r.timezone, 64);
      return {
        name: clean(r.name, 120),
        title: clean(r.title, 120),
        email: clean(r.email, 200).toLowerCase(),
        phone: clean(r.phone, 40),
        timezone: VALID_TZ.has(tz) ? tz : fallbackTz,
        notes: clean(r.notes, 1000)
      };
    })
    .filter((m) => m.name || m.email);
}

/** The client fields shared by create and edit, cleaned for prisma. */
export function clientProfileData(body: ClientProfileInput) {
  const timezone = body.timezone && VALID_TZ.has(body.timezone) ? body.timezone : "America/Chicago";
  const multiTimezone = !!body.multiTimezone;
  // With one timezone, everyone on the team is in the client's timezone.
  const team = parseClientTeam(body.clientTeam, timezone).map((m) => (multiTimezone ? m : { ...m, timezone }));
  return {
    name: clean(body.name, 120),
    contactTitle: orNull(body.contactTitle, 120),
    contactPhone: orNull(body.contactPhone, 40),
    companyName: orNull(body.companyName, 200),
    companyAddress: orNull(body.companyAddress, 500),
    companyPhone: orNull(body.companyPhone, 40),
    timezone,
    multiTimezone,
    clientTeam: team
  };
}

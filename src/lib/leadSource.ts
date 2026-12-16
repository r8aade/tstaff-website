// Server-side: cleans the ad-source data a form sends, and turns it into one readable line.

const ALLOWED = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
  "li_fat_id",
  "gclid",
  "landing_page",
  "referrer",
  "captured_at"
] as const;

export type LeadSource = Partial<Record<(typeof ALLOWED)[number], string>>;

export function cleanLeadSource(raw: unknown): LeadSource | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: LeadSource = {};
  for (const key of ALLOWED) {
    const v = (raw as Record<string, unknown>)[key];
    if (typeof v === "string" && v.trim()) out[key] = v.trim().slice(0, 200);
  }
  return Object.keys(out).length ? out : null;
}

// e.g. "Source: facebook / paid_social / tstaff-leads-jan (ad: still-doing-it) · Meta click · landed on /contact"
export function describeLeadSource(source: LeadSource | null): string {
  if (!source) return "Source: direct or organic (no ad tracking)";
  const parts: string[] = [];
  const main = [source.utm_source, source.utm_medium, source.utm_campaign].filter(Boolean).join(" / ");
  if (main) parts.push(source.utm_content ? `${main} (ad: ${source.utm_content})` : main);
  if (source.fbclid) parts.push("Meta click");
  if (source.li_fat_id) parts.push("LinkedIn click");
  if (source.gclid) parts.push("Google Ads click");
  if (source.referrer) parts.push(`from ${source.referrer}`);
  if (source.landing_page) parts.push(`landed on ${source.landing_page}`);
  return `Source: ${parts.join(" · ") || "unknown"}`;
}

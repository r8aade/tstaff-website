// Browser-side ad attribution: remembers which ad or link brought a visitor, so the
// quote form and onboarding form can send it with the lead. Stored in localStorage for
// 90 days. A visit that arrives with new tracking parameters replaces the old ones
// (last ad click wins), a plain visit keeps them.

export const ATTRIBUTION_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
  "li_fat_id",
  "gclid"
] as const;

export type Attribution = Partial<Record<(typeof ATTRIBUTION_KEYS)[number] | "landing_page" | "referrer" | "captured_at", string>>;

const STORAGE_KEY = "tstaff_attribution";
const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

export function captureAttribution() {
  if (typeof window === "undefined") return;
  try {
    const params = new URLSearchParams(window.location.search);
    const found: Attribution = {};
    for (const key of ATTRIBUTION_KEYS) {
      const value = params.get(key);
      if (value) found[key] = value.slice(0, 200);
    }
    if (Object.keys(found).length === 0) return;

    found.landing_page = window.location.pathname.slice(0, 200);
    let ref = "";
    try {
      ref = document.referrer ? new URL(document.referrer).hostname : "";
    } catch {}
    if (ref) found.referrer = ref.slice(0, 200);
    found.captured_at = new Date().toISOString();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(found));
  } catch {
    // Private mode or storage blocked: tracking is best-effort.
  }
}

export function getAttribution(): Attribution {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as Attribution;
    if (data.captured_at && Date.now() - Date.parse(data.captured_at) > MAX_AGE_MS) {
      window.localStorage.removeItem(STORAGE_KEY);
      return {};
    }
    return data;
  } catch {
    return {};
  }
}

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    lintrk?: (...args: unknown[]) => void;
  }
}

// Fires the "Lead" conversion in the Meta Pixel and LinkedIn Insight Tag, when they are installed.
export function trackLead() {
  if (typeof window === "undefined") return;
  try {
    window.fbq?.("track", "Lead");
    const conversionId = process.env.NEXT_PUBLIC_LINKEDIN_LEAD_CONVERSION_ID;
    if (conversionId) window.lintrk?.("track", { conversion_id: Number(conversionId) });
  } catch {}
}

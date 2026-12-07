// Location captured by the phone at clock in / clock out.

export type GeoReading =
  | { ok: true; lat: number; lng: number; accuracy: number }
  | { ok: false; issue: GeoIssue };

export type GeoIssue = "denied" | "unavailable" | "timeout" | "unsupported";

const ISSUES: GeoIssue[] = ["denied", "unavailable", "timeout", "unsupported"];

export const GEO_ISSUE_TEXT: Record<GeoIssue, string> = {
  denied: "Location blocked on phone",
  unavailable: "Phone could not find location",
  timeout: "Location timed out",
  unsupported: "Phone does not support location"
};

/** Runs in the browser. Never throws: a missing location is recorded, not blocking.
 *  Tries precise GPS first; if the phone can't get a fix (indoors, GPS off), falls back to a
 *  rougher Wi-Fi/cell location, which also accepts a reading from the last 10 minutes. */
export async function readLocation(): Promise<GeoReading> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return { ok: false, issue: "unsupported" };
  }
  const precise = await tryLocation({ enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  if (precise.ok || precise.issue === "denied") return precise;
  const rough = await tryLocation({ enableHighAccuracy: false, timeout: 30000, maximumAge: 600000 });
  return rough.ok ? rough : precise;
}

function tryLocation(options: PositionOptions): Promise<GeoReading> {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          ok: true,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy)
        }),
      (err) =>
        resolve({
          ok: false,
          issue: err.code === err.PERMISSION_DENIED ? "denied" : err.code === err.TIMEOUT ? "timeout" : "unavailable"
        }),
      options
    );
  });
}

/** Rough location from the visitor's internet connection (Vercel adds these headers on the live
 *  site). Used when a computer can't report its own location. City-level only, and a VPN can fake
 *  it, so it's stored with a large accuracy and an "ip|City, CC" marker the admin screens show. */
export const IP_ACCURACY_M = 25000;
export function ipGeo(h: { get(name: string): string | null }): {
  lat: number; lng: number; accuracy: number; issue: string;
} | null {
  const lat = Number(h.get("x-vercel-ip-latitude"));
  const lng = Number(h.get("x-vercel-ip-longitude"));
  if (!h.get("x-vercel-ip-latitude") || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let city = h.get("x-vercel-ip-city") ?? "";
  try { city = decodeURIComponent(city); } catch { /* keep raw */ }
  const place = [city, h.get("x-vercel-ip-country")].filter(Boolean).join(", ").slice(0, 80);
  return { lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4, accuracy: IP_ACCURACY_M, issue: `ip|${place}` };
}

/** "Quezon City, PH" if this punch used internet location, else null. */
export function ipPlace(issue: string | null): string | null {
  return issue?.startsWith("ip|") ? issue.slice(3) || "unknown area" : null;
}

/** Server side: turn whatever the phone sent into safe database fields. */
export function cleanGeo(input: unknown): { lat: number | null; lng: number | null; accuracy: number | null; issue: string | null } {
  const g = input as Partial<{ ok: boolean; lat: unknown; lng: unknown; accuracy: unknown; issue: unknown }> | null;
  if (g && g.ok === true) {
    const lat = Number(g.lat);
    const lng = Number(g.lng);
    const acc = Number(g.accuracy);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return {
        lat: Math.round(lat * 1e6) / 1e6,
        lng: Math.round(lng * 1e6) / 1e6,
        accuracy: Number.isFinite(acc) && acc >= 0 ? Math.min(Math.round(acc), 1_000_000) : null,
        issue: null
      };
    }
  }
  const issue = ISSUES.find((i) => i === g?.issue) ?? "unavailable";
  return { lat: null, lng: null, accuracy: null, issue };
}

export function mapUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

/** Straight-line distance in km, used to flag when clock out is far from clock in. */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

"use client";

import type { GeoIssue } from "@/lib/geo";

type Device = "ios" | "android" | "windows" | "mac" | "other";
type Browser = "chrome" | "safari" | "edge" | "firefox" | "samsung" | "other";

/** Works out phone vs computer (and which kind) from the browser, so we can show the right steps. */
export function detectDevice(): { device: Device; browser: Browser; isPhone: boolean } {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const touchMac = /Macintosh/.test(ua) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1; // iPad
  const device: Device = /iPhone|iPad|iPod/.test(ua) || touchMac
    ? "ios"
    : /Android/.test(ua)
      ? "android"
      : /Windows/.test(ua)
        ? "windows"
        : /Macintosh|Mac OS X/.test(ua)
          ? "mac"
          : "other";
  const browser: Browser = /SamsungBrowser/.test(ua)
    ? "samsung"
    : /Edg\//.test(ua)
      ? "edge"
      : /CriOS|Chrome\//.test(ua)
        ? "chrome"
        : /FxiOS|Firefox\//.test(ua)
          ? "firefox"
          : /Safari\//.test(ua)
            ? "safari"
            : "other";
  return { device, browser, isPhone: device === "ios" || device === "android" };
}

const BROWSER_NAME: Record<Browser, string> = {
  chrome: "Chrome",
  safari: "Safari",
  edge: "Edge",
  firefox: "Firefox",
  samsung: "Samsung Internet",
  other: "your browser"
};

function steps(device: Device, browser: Browser): string[] {
  const b = BROWSER_NAME[browser];
  switch (device) {
    case "ios":
      return [
        "Open the Settings app → Privacy & Security → Location Services, and turn it On.",
        browser === "safari" || browser === "other"
          ? "In that same list, tap Safari Websites and choose While Using the App."
          : `In that same list, tap ${b} and choose While Using the App.`,
        "Come back here, tap Clock In, and tap Allow when asked."
      ];
    case "android":
      return [
        "Swipe down from the top of the screen and turn on Location (or Settings → Location → On).",
        "In Settings → Location → Location services, turn on Google Location Accuracy.",
        `In ${b}, tap ⋮ → Settings → Site settings → Location, and make sure talntstaffing.com is not blocked.`,
        "Come back here, tap Clock In, and tap Allow when asked."
      ];
    case "windows":
      return [
        "Click Start → Settings → Privacy & security → Location. Turn ON all three: Location services, Let apps access your location, and Let desktop apps access your location (Chrome needs this last one).",
        `In ${b}, click the icon to the left of the web address → Permissions or Site settings → set Location to Allow.`,
        "Turn on Wi-Fi, even if you use a cable. Computers find their location from nearby Wi-Fi.",
        "Come back here and click Clock In again."
      ];
    case "mac":
      return [
        `Click the Apple menu → System Settings → Privacy & Security → Location Services. Turn it on, and turn it on for ${b}.`,
        `In ${b}, allow location for talntstaffing.com (the icon by the web address, or ${browser === "safari" ? "Safari → Settings → Websites → Location" : "Site settings → Location"}).`,
        "Turn on Wi-Fi. Computers find their location from nearby Wi-Fi.",
        "Come back here and click Clock In again."
      ];
    default:
      return [
        "Turn on Location (location services) in your device settings.",
        "Allow location for talntstaffing.com in your browser.",
        "Come back here and tap Clock In again."
      ];
  }
}

export default function LocationHelp({
  issue,
  onRetry,
  onApprox,
  busy
}: {
  issue: GeoIssue;
  onRetry: () => void;
  onApprox?: () => void;
  busy: boolean;
}) {
  const { device, browser, isPhone } = detectDevice();
  const what = isPhone ? "phone" : "computer";
  const why =
    issue === "denied"
      ? `Location is blocked for this site on your ${what}.`
      : issue === "unsupported"
        ? `This browser can't share your location. Try ${device === "ios" ? "Safari" : "Chrome"}.`
        : issue === "timeout"
          ? `Your ${what} took too long to find your location (Windows and Wi-Fi can be slow the first time).`
          : `Your ${what} could not find your location.`;

  return (
    <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-ink-900">
      <p className="font-semibold">Turn on location to clock in</p>
      <p className="mt-1">{why} Talnt needs your location when you clock in.</p>
      <p className="mt-1 text-xs text-ink-700">Reason code: {issue}{isPhone ? "" : " · computer"} · {device} · {browser}</p>
      {!isPhone && (
        <p className="mt-3 rounded-lg bg-white p-3">
          <strong>Best fix: use your phone.</strong> Open <strong>talntstaffing.com/app</strong> on your phone, sign in, and clock in there. Phones find your location reliably.
        </p>
      )}
      {!isPhone && <p className="mt-3 font-medium">Or fix this computer:</p>}
      <ol className="mt-3 list-decimal space-y-1.5 pl-5">
        {steps(device, browser).map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <button
        type="button"
        onClick={onRetry}
        disabled={busy}
        className="mt-4 w-full rounded-xl bg-brand-600 px-4 py-3 text-base font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Checking location..." : "Try again"}
      </button>
      {onApprox && (
        <>
          <button
            type="button"
            onClick={onApprox}
            disabled={busy}
            className="mt-2 w-full rounded-xl border border-ink-900/20 bg-white px-4 py-3 text-sm font-semibold text-ink-900 disabled:opacity-60"
          >
            No phone right now? Use approximate location from this computer
          </button>
          <p className="mt-1 text-center text-xs text-ink-700">
            Uses your internet connection&apos;s area (about city level). Talnt will see this punch as approximate.
          </p>
        </>
      )}
    </div>
  );
}

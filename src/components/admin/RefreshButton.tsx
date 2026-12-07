"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

/** Re-loads the page's data from the server without a full page reload. */
export default function RefreshButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      onClick={() => start(() => router.refresh())}
      disabled={pending}
      className="rounded-md border border-ink-900/15 px-3 py-1 text-xs font-medium text-ink-900 hover:bg-ink-900/[0.03] disabled:opacity-60"
    >
      {pending ? "Refreshing..." : "Refresh"}
    </button>
  );
}

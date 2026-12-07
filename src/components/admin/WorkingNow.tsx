import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { COMPANY_TIMEZONE, fmtDuration, fmtTime, workedMinutes } from "@/lib/time";
import RefreshButton from "@/components/admin/RefreshButton";

/** "Working right now" panel: everyone with an open punch, as of page load. Refresh button re-checks. */
export default async function WorkingNow() {
  const open = await prisma.timeEntry.findMany({
    where: { status: "OPEN", employee: { archivedAt: null } },
    include: { employee: { include: { user: true } }, assignment: { include: { client: true } } },
    orderBy: { clockIn: "asc" }
  });
  const now = new Date();

  return (
    <section className="rounded-lg border border-ink-900/10 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-ink-900">
          <span className={`mr-2 inline-block h-2 w-2 rounded-full align-middle ${open.length ? "bg-green-500" : "bg-ink-900/20"}`} />
          Working right now ({open.length})
        </h2>
        <span className="flex items-center gap-3 text-xs text-ink-700">
          As of {fmtTime(now, COMPANY_TIMEZONE)}
          <RefreshButton />
        </span>
      </div>
      {open.length === 0 ? (
        <p className="mt-2 text-sm text-ink-700">Nobody is clocked in.</p>
      ) : (
        <ul className="mt-3 divide-y divide-ink-900/10">
          {open.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <div>
                <Link href={`/admin/employees/${t.employeeId}`} className="font-medium text-ink-900 hover:text-brand-600">
                  {t.employee.user.name}
                </Link>
                <span className="text-ink-700"> for {t.assignment.client.companyName || t.assignment.client.name}</span>
                {t.breakStartedAt && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">On break</span>}
              </div>
              <div className="text-ink-700">
                since {fmtTime(t.clockIn, COMPANY_TIMEZONE)} ·{" "}
                <span className="font-medium text-ink-900">{fmtDuration(workedMinutes(t, now))}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

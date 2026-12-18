import { prisma } from "@/lib/prisma";
import { requireEmployee } from "@/lib/session";
import { fmtDate, fmtTime, tzAbbr, tzLabel, ymdInTz } from "@/lib/time";
import { parseClientTeam } from "@/lib/clientProfile";
import { CLIENT_FILE_KINDS } from "@/lib/clientFiles";

export const dynamic = "force-dynamic";

function fmtYmd(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
}
const kindLabel = (k: string) => CLIENT_FILE_KINDS.find((x) => x.value === k)?.label ?? k;
const card = "rounded-2xl border border-ink-900/10 bg-white p-4";

/** What staff need to know about the client(s) they work for. */
export default async function MyClientPage() {
  const employee = await requireEmployee();
  const now = new Date();
  const assignments = await prisma.assignment.findMany({
    where: { employeeId: employee.id, active: true, client: { isInternal: false } },
    include: {
      client: {
        include: {
          clientFiles: {
            select: { id: true, kind: true, title: true, note: true, fileName: true, createdAt: true },
            orderBy: { createdAt: "desc" }
          },
          clientDaysOff: { orderBy: { startDate: "asc" } }
        }
      }
    },
    orderBy: { createdAt: "asc" }
  });

  if (assignments.length === 0) {
    return (
      <div className={card}>
        <h1 className="text-lg font-semibold text-ink-900">My Client</h1>
        <p className="mt-2 text-sm text-ink-700">You are not assigned to a client yet. Your client&apos;s details will show here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {assignments.map(({ id, role, client: c }) => {
        const team = parseClientTeam(c.clientTeam, c.timezone);
        const today = ymdInTz(now, c.timezone);
        const offNow = c.clientDaysOff.filter((d) => d.startDate <= today && d.endDate >= today);
        const upcoming = c.clientDaysOff.filter((d) => d.startDate > today);
        const tzs = Array.from(new Set([c.timezone, ...(c.multiTimezone ? team.map((m) => m.timezone) : [])]));
        return (
          <div key={id} className="space-y-4">
            <div>
              <h1 className="text-xl font-bold text-ink-900">{c.companyName || c.name}</h1>
              {role && <p className="text-sm text-ink-700">Your role: {role}</p>}
            </div>

            {offNow.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <b>Today ({fmtYmd(today)}):</b>{" "}
                {offNow.map((d) => `${d.person || "Whole company"} off (${d.label})`).join(", ")}
              </div>
            )}

            <section className={card}>
              <h2 className="font-semibold text-ink-900">Their time now</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {tzs.map((tz) => (
                  <li key={tz} className="flex justify-between">
                    <span className="text-ink-700">{tzLabel(tz)}</span>
                    <span className="font-medium text-ink-900">
                      {fmtTime(now, tz)} {tzAbbr(tz, now)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={`${card} text-sm`}>
              <h2 className="font-semibold text-ink-900">Company</h2>
              {c.companyAddress && <p className="mt-1 whitespace-pre-line text-ink-700">{c.companyAddress}</p>}
              {c.companyPhone && (
                <a href={`tel:${c.companyPhone}`} className="mt-1 block text-brand-600">
                  {c.companyPhone}
                </a>
              )}
              <h2 className="mt-3 font-semibold text-ink-900">Main contact</h2>
              <p className="mt-1">
                {c.name}
                {c.contactTitle ? `, ${c.contactTitle}` : ""}
              </p>
              <a href={`mailto:${c.email}`} className="block text-brand-600">
                {c.email}
              </a>
              {c.contactPhone && (
                <a href={`tel:${c.contactPhone}`} className="block text-brand-600">
                  {c.contactPhone}
                </a>
              )}
            </section>

            <section className={`${card} text-sm`}>
              <h2 className="font-semibold text-ink-900">Who you work with</h2>
              {team.length === 0 ? (
                <p className="mt-2 text-ink-700">Not added yet. Ask your manager.</p>
              ) : (
                <ul className="mt-2 divide-y divide-ink-900/10">
                  {team.map((m, i) => (
                    <li key={i} className="py-2.5">
                      <div className="flex justify-between gap-2">
                        <span className="font-medium text-ink-900">
                          {m.name || m.email}
                          {m.title && <span className="font-normal text-ink-700">, {m.title}</span>}
                        </span>
                        {c.multiTimezone && (
                          <span className="shrink-0 text-xs text-ink-700">
                            {fmtTime(now, m.timezone)} {tzAbbr(m.timezone, now)}
                          </span>
                        )}
                      </div>
                      {m.notes && <p className="text-ink-700">{m.notes}</p>}
                      {m.email && (
                        <a href={`mailto:${m.email}`} className="block text-brand-600">
                          {m.email}
                        </a>
                      )}
                      {m.phone && (
                        <a href={`tel:${m.phone}`} className="block text-brand-600">
                          {m.phone}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={`${card} text-sm`}>
              <h2 className="font-semibold text-ink-900">Holidays and vacations</h2>
              <p className="text-xs text-ink-700">Dates are in the client&apos;s timezone.</p>
              {upcoming.length === 0 ? (
                <p className="mt-2 text-ink-700">None coming up.</p>
              ) : (
                <ul className="mt-2 divide-y divide-ink-900/10">
                  {upcoming.map((d) => (
                    <li key={d.id} className="py-2">
                      <span className="font-medium text-ink-900">
                        {fmtYmd(d.startDate)}
                        {d.endDate !== d.startDate ? ` – ${fmtYmd(d.endDate)}` : ""}
                      </span>
                      <span className="text-ink-700">
                        {" "}
                        · {d.label} · {d.person || "Whole company"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={`${card} text-sm`}>
              <h2 className="font-semibold text-ink-900">Files and notices</h2>
              {c.clientFiles.length === 0 ? (
                <p className="mt-2 text-ink-700">Nothing yet.</p>
              ) : (
                <ul className="mt-2 divide-y divide-ink-900/10">
                  {c.clientFiles.map((f) => (
                    <li key={f.id} className="py-2.5">
                      <span className="mr-2 rounded bg-ink-900/5 px-1.5 py-0.5 text-xs text-ink-700">{kindLabel(f.kind)}</span>
                      {f.fileName ? (
                        <a href={`/api/client-files/${f.id}`} target="_blank" rel="noopener" className="font-medium text-brand-600">
                          {f.title}
                        </a>
                      ) : (
                        <span className="font-medium text-ink-900">{f.title}</span>
                      )}
                      {f.note && <p className="mt-1 whitespace-pre-wrap break-words text-ink-700">{f.note}</p>}
                      <p className="mt-0.5 text-xs text-ink-700">{fmtDate(f.createdAt, employee.timezone)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        );
      })}
    </div>
  );
}

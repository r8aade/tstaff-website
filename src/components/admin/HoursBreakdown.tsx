import Link from "next/link";
import { decHours, weekStart, type HoursPiece } from "@/lib/hours";
import { fmtTime, tzAbbr, tzLabel } from "@/lib/time";
import StatusBadge from "@/components/employee/StatusBadge";

type ShiftInfo = { client: string; status: string; notes: string | null; clockIn: Date; clockOut: Date | null };

const fmtDay = (ymd: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...opts }).format(new Date(`${ymd}T00:00:00Z`));
const dayLabel = (ymd: string) => fmtDay(ymd, { weekday: "short", month: "numeric", day: "numeric" });
const md = (ymd: string) => fmtDay(ymd, { month: "short", day: "numeric" });

/**
 * One person's hours for the selected range, laid out like Connecteam's timesheet:
 * summary on top, then every day (newest first) with each shift piece, daily and weekly
 * totals, regular and overtime. A shift past midnight shows as two pieces with a moon.
 */
export default function HoursBreakdown({
  name,
  employeeId,
  rangeLabel,
  days,
  pieces,
  shifts,
  tz,
  ptoMinutes,
  closeHref
}: {
  name: string;
  employeeId: string;
  rangeLabel: string;
  days: string[];
  pieces: HoursPiece[];
  shifts: Map<string, ShiftInfo>;
  tz: string;
  ptoMinutes: number;
  closeHref: string;
}) {
  const inRange = pieces.filter((p) => days.includes(p.ymd));
  const total = inRange.reduce((t, p) => t + p.minutes, 0);
  const ot = inRange.reduce((t, p) => t + p.otMinutes, 0);
  const workedDays = new Set(inRange.filter((p) => p.minutes >= 0.5).map((p) => p.ymd)).size;

  // Weeks (Sun–Sat) inside the range, newest first; days newest first within each.
  const weeks = new Map<string, string[]>();
  for (const d of days) {
    const w = weekStart(d);
    weeks.set(w, [...(weeks.get(w) ?? []), d]);
  }
  const weekList = [...weeks.entries()].reverse();

  const cell = "px-2 py-2";
  const num = `${cell} text-right tabular-nums`;

  return (
    <section id="breakdown" className="scroll-mt-4 rounded-lg border border-brand-600/30 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-ink-900">
          {name} · {rangeLabel}
        </h2>
        <div className="flex gap-4 text-sm">
          <Link href={`/admin/employees/${employeeId}`} className="text-brand-600">
            Employee page
          </Link>
          <Link href={closeHref} className="font-medium text-ink-700">
            Close ✕
          </Link>
        </div>
      </div>
      <p className="mt-0.5 text-xs text-ink-700">
        Times in {tzLabel(tz)} ({tzAbbr(tz)})
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-ink-900/[0.03] px-4 py-3 text-sm">
        <Stat value={decHours(total - ot)} label="Regular" />
        <span className="text-ink-700">+</span>
        <Stat value={decHours(ot)} label="Overtime" warn={ot >= 0.5} />
        <span className="text-ink-700">+</span>
        <Stat value={decHours(ptoMinutes)} label="Paid time off" />
        <span className="text-ink-700">=</span>
        <Stat value={decHours(total + ptoMinutes)} label="Total paid hours" />
        <span className="ml-auto" />
        <Stat value={String(workedDays)} label="Worked days" />
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-ink-700">
            <tr className="border-b border-ink-900/10">
              <th className={cell}>Date</th>
              <th className={cell}>Client</th>
              <th className={cell}>Start</th>
              <th className={cell}>End</th>
              <th className={`${cell} text-right`}>Hours</th>
              <th className={`${cell} text-right`}>Daily total</th>
              <th className={`${cell} text-right`}>Weekly total</th>
              <th className={`${cell} text-right`}>Regular</th>
              <th className={`${cell} text-right`}>Overtime</th>
              <th className={cell}>Status</th>
              <th className={cell}>Employee notes</th>
            </tr>
          </thead>
          {weekList.map(([w, wDays]) => {
            const wPieces = inRange.filter((p) => wDays.includes(p.ymd));
            const wTotal = wPieces.reduce((t, p) => t + p.minutes, 0);
            type Row = { d: string; p: HoursPiece | null; i: number; n: number };
            const rows = [...wDays].reverse().flatMap((d): Row[] => {
              const dp = wPieces.filter((p) => p.ymd === d);
              return dp.length ? dp.map((p, i) => ({ d, p, i, n: dp.length })) : [{ d, p: null, i: 0, n: 1 }];
            });
            return (
              <tbody key={w} className="border-b border-ink-900/10">
                <tr>
                  <td colSpan={11} className="bg-ink-900/[0.04] px-2 py-1 text-center text-xs font-semibold text-ink-700">
                    {md(wDays[0])} – {md(wDays[wDays.length - 1])}
                  </td>
                </tr>
                {rows.map(({ d, p, i, n }, rowIdx) => {
                  const dp = wPieces.filter((x) => x.ymd === d);
                  const dTotal = dp.reduce((t, x) => t + x.minutes, 0);
                  const dOt = dp.reduce((t, x) => t + x.otMinutes, 0);
                  const s = p ? shifts.get(p.shiftId) : undefined;
                  // Pieces of a shift that crosses midnight start or end at midnight.
                  const fromYesterday = !!p && !!s && p.start.getTime() > s.clockIn.getTime();
                  const toTomorrow = !!p && !!s && !p.open && !!s.clockOut && p.end.getTime() < s.clockOut.getTime();
                  return (
                    <tr key={`${d}-${p?.shiftId ?? "none"}-${i}`} className="border-t border-ink-900/5 align-top">
                      {i === 0 && (
                        <td rowSpan={n} className={`${cell} whitespace-nowrap font-semibold text-ink-900`}>
                          {dayLabel(d)}
                        </td>
                      )}
                      {p ? (
                        <>
                          <td className={cell}>{s?.client ?? ""}</td>
                          <td className={`${cell} whitespace-nowrap tabular-nums`}>
                            {fromYesterday ? <span title="Shift started the day before">🌙 {fmtTime(p.start, tz)}</span> : fmtTime(p.start, tz)}
                          </td>
                          <td className={`${cell} whitespace-nowrap tabular-nums`}>
                            {p.open ? "now" : toTomorrow ? <span title="Shift continues past midnight">{fmtTime(p.end, tz)} 🌙</span> : fmtTime(p.end, tz)}
                          </td>
                          <td className={num}>{decHours(p.minutes)}</td>
                        </>
                      ) : (
                        <>
                          <td className={`${cell} text-ink-900/30`}>--</td>
                          <td className={`${cell} text-ink-900/30`}>--</td>
                          <td className={`${cell} text-ink-900/30`}>--</td>
                          <td className={`${num} text-ink-900/30`}>--</td>
                        </>
                      )}
                      {i === 0 && (
                        <td rowSpan={n} className={`${num} font-semibold text-ink-900`}>
                          {dTotal >= 0.5 ? decHours(dTotal) : <span className="text-ink-900/30">--</span>}
                        </td>
                      )}
                      {rowIdx === 0 && (
                        <td rowSpan={rows.length} className={`${num} border-x border-ink-900/10 align-middle text-base font-semibold text-ink-900`}>
                          {decHours(wTotal)}
                        </td>
                      )}
                      {i === 0 && (
                        <>
                          <td rowSpan={n} className={num}>
                            {dTotal - dOt >= 0.5 ? decHours(dTotal - dOt) : <span className="text-ink-900/30">--</span>}
                          </td>
                          <td rowSpan={n} className={`${num} ${dOt >= 0.5 ? "font-semibold text-amber-700" : "text-ink-900/30"}`}>
                            {dOt >= 0.5 ? decHours(dOt) : "--"}
                          </td>
                        </>
                      )}
                      <td className={cell}>{s && <StatusBadge status={s.status as never} />}</td>
                      <td className={`${cell} max-w-[16rem] break-words text-ink-700`}>{s?.notes ?? ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            );
          })}
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-700">
        🌙 A shift past midnight is split at midnight, so each day shows only its own part. Overtime is hours past 40 in a
        Sunday–Saturday week.
      </p>
    </section>
  );
}

function Stat({ value, label, warn }: { value: string; label: string; warn?: boolean }) {
  return (
    <span>
      <span className={`block text-lg font-semibold tabular-nums ${warn ? "text-amber-700" : "text-ink-900"}`}>{value}</span>
      <span className="text-xs text-ink-700">{label}</span>
    </span>
  );
}

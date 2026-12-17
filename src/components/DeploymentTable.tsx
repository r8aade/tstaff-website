"use client";

// Rithum-style drop-down list where the people are the product: each client is a parent row,
// the people deployed to it are child rows, and each person opens to their detail.
// mode "admin" shows every client plus pay rates and margin; "client" shows one client's team.
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import type { ClientRow, PersonRow } from "@/lib/deployments";

const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: cents % 100 ? 2 : 0 });
const hrs = (mins: number) => {
  const h = mins / 60;
  return h === 0 ? "0h" : h < 10 ? `${h.toFixed(1)}h` : `${Math.round(h)}h`;
};

/** Copy of a set with one id added or removed. */
const flipSet = (set: Set<string>, id: string) => {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

const STATUS_STYLE: Record<PersonRow["status"], string> = {
  working: "bg-green-50 text-green-700 ring-green-600/20",
  break: "bg-amber-50 text-amber-700 ring-amber-600/20",
  timeoff: "bg-sky-50 text-sky-700 ring-sky-600/20",
  off: "bg-ink-900/[0.04] text-ink-700 ring-ink-900/10"
};

function StatusPill({ p }: { p: PersonRow }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLE[p.status]}`}>
      {(p.status === "working" || p.status === "break") && (
        <span className={`h-1.5 w-1.5 rounded-full ${p.status === "working" ? "animate-pulse bg-green-500" : "bg-amber-500"}`} />
      )}
      {p.statusText}
    </span>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={`h-4 w-4 shrink-0 text-ink-700 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>
      <path fillRule="evenodd" d="M7.2 14.8a.75.75 0 0 1 0-1.06L10.94 10 7.2 6.26a.75.75 0 1 1 1.06-1.06l4.27 4.27a.75.75 0 0 1 0 1.06L8.26 14.8a.75.75 0 0 1-1.06 0Z" clipRule="evenodd" />
    </svg>
  );
}

function Avatar({ p, size = "h-8 w-8 text-xs", dot = true }: { p: PersonRow; size?: string; dot?: boolean }) {
  return (
    <span className={`relative inline-flex ${size} shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800`}>
      {p.initials}
      {dot && (p.status === "working" || p.status === "break") && (
        <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${p.status === "working" ? "bg-green-500" : "bg-amber-500"}`} />
      )}
    </span>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-ink-900/10 bg-white px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-700">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums text-ink-900">{value}</p>
      {sub && <p className="text-xs text-ink-700">{sub}</p>}
    </div>
  );
}

/** The opened-up view of one person: what they do, when, and their last 7 days. */
function PersonDetail({ p, admin }: { p: PersonRow; admin: boolean }) {
  const max = Math.max(60, ...p.last7.map((d) => d.mins));
  return (
    <div className="grid gap-5 px-4 py-4 sm:grid-cols-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-700">What they do</p>
        {p.functions.length ? (
          <ul className="mt-2 space-y-1 text-sm text-ink-900">
            {p.functions.map((f) => (
              <li key={f} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                {f}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-700">{admin ? "No functions listed yet. Add them on the client page." : "Ask your Talnt contact to list their tasks here."}</p>
        )}
      </div>
      <div className="space-y-2 text-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-700">Schedule</p>
        <p className="text-ink-900">{p.schedule ?? "Not set"}</p>
        {p.schedHoursPerWeek != null && <p className="text-ink-700">{p.schedHoursPerWeek} hrs/week scheduled</p>}
        <p className="text-ink-700">With you since {p.since}</p>
        {p.timeOff.length > 0 && <p className="text-sky-700">Time off: {p.timeOff.join("; ")}</p>}
        {admin && (
          <p className="text-ink-700">
            {p.email} · {p.country}
          </p>
        )}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-700">Last 7 days</p>
        <div className="mt-2 flex h-20 items-end gap-1.5">
          {p.last7.map((d, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-14 w-full items-end">
                <div
                  title={hrs(d.mins)}
                  className={`w-full rounded-t ${i === 6 ? "bg-brand-500" : "bg-brand-200"}`}
                  style={{ height: `${d.mins ? Math.max(6, (d.mins / max) * 100) : 0}%` }}
                />
              </div>
              <span className="text-[10px] text-ink-700">{d.label}</span>
            </div>
          ))}
        </div>
        <p className="mt-1 text-xs text-ink-700">
          Today {hrs(p.todayMins)} · week {hrs(p.weekMins)} · month {hrs(p.monthMins)}
        </p>
      </div>
    </div>
  );
}

const th = "px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink-700";
const td = "px-3 py-3 align-middle";

function PersonRows({ p, admin, open, toggle, indent }: { p: PersonRow; admin: boolean; open: boolean; toggle: () => void; indent: boolean }) {
  const margin = p.payRateCents != null ? p.billRateCents - p.payRateCents : null;
  return (
    <Fragment>
      <tr className={`cursor-pointer border-t border-ink-900/5 hover:bg-brand-50/50 ${indent ? "bg-paper/60" : ""}`} onClick={toggle}>
        <td className={`${td} ${indent ? "pl-9" : ""}`}>
          <div className="flex items-center gap-2.5">
            <Chevron open={open} />
            <Avatar p={p} />
            <div className="min-w-0">
              {admin ? (
                <Link href={`/admin/employees/${p.employeeId}`} onClick={(e) => e.stopPropagation()} className="font-medium text-ink-900 hover:text-brand-600">
                  {p.name}
                </Link>
              ) : (
                <p className="font-medium text-ink-900">{p.name}</p>
              )}
              <p className="truncate text-xs text-ink-700">{p.role}</p>
            </div>
          </div>
        </td>
        <td className={`${td} hidden lg:table-cell`}>
          <div className="flex max-w-[16rem] flex-wrap gap-1">
            {p.functions.slice(0, 3).map((f) => (
              <span key={f} className="truncate rounded bg-ink-900/[0.05] px-1.5 py-0.5 text-xs text-ink-900">
                {f}
              </span>
            ))}
            {p.functions.length > 3 && <span className="text-xs text-ink-700">+{p.functions.length - 3}</span>}
            {p.functions.length === 0 && <span className="text-xs text-ink-700">—</span>}
          </div>
        </td>
        <td className={`${td} hidden text-xs text-ink-700 md:table-cell`}>{p.schedule ?? "—"}</td>
        <td className={td}>
          <StatusPill p={p} />
        </td>
        <td className={`${td} text-right tabular-nums`}>{hrs(p.weekMins)}</td>
        <td className={`${td} text-right tabular-nums`}>{hrs(p.monthMins)}</td>
        <td className={`${td} whitespace-nowrap text-right tabular-nums`}>
          {money(p.billRateCents)}/hr
          {admin && margin != null && (
            <div className="whitespace-nowrap text-xs text-ink-700">
              pay {money(p.payRateCents!)} · <span className={margin >= 0 ? "text-green-700" : "text-red-700"}>+{money(margin)}</span>
            </div>
          )}
        </td>
        {admin && <td className={`${td} text-right tabular-nums text-ink-700`}>{money(p.estMonthlyCents)}</td>}
      </tr>
      {open && (
        <tr className="border-t border-ink-900/5 bg-white">
          <td colSpan={admin ? 8 : 7} className={indent ? "pl-9" : ""}>
            <div className="border-l-2 border-brand-500">
              <PersonDetail p={p} admin={admin} />
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

function PeopleHead({ admin }: { admin: boolean }) {
  return (
    <tr className="bg-ink-900/[0.03]">
      <th className={th}>Person · role</th>
      <th className={`${th} hidden lg:table-cell`}>Functions</th>
      <th className={`${th} hidden md:table-cell`}>Schedule</th>
      <th className={th}>Now</th>
      <th className={`${th} text-right`}>Week</th>
      <th className={`${th} text-right`}>Month</th>
      <th className={`${th} text-right`}>Rate</th>
      {admin && <th className={`${th} text-right`}>Est./mo</th>}
    </tr>
  );
}

/** One client's team (client dashboard, admin client page). */
export function TeamTable({ client, admin = false }: { client: ClientRow; admin?: boolean }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setOpen((s) => flipSet(s, id));
  const p = client.people;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="People deployed" value={String(p.length)} sub={`${client.roles.length} ${client.roles.length === 1 ? "role" : "roles"}`} />
        <Kpi label="Working now" value={String(client.workingNow)} sub={`${client.tzAbbr} time`} />
        <Kpi label="Hours this week" value={hrs(client.weekMins)} />
        <Kpi label="Hours this month" value={hrs(client.monthMins)} />
      </div>
      {p.length === 0 ? (
        <p className="rounded-lg border border-ink-900/10 bg-white p-6 text-center text-sm text-ink-700">No one is deployed yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-ink-900/10 bg-white">
          <div className="flex items-center justify-between border-b border-ink-900/10 px-3 py-2 text-xs text-ink-700">
            <span>Click a person to see what they do and their last 7 days.</span>
            <button
              type="button"
              onClick={() => setOpen(open.size ? new Set() : new Set(p.map((x) => x.assignmentId)))}
              className="font-medium text-brand-600"
            >
              {open.size ? "Collapse all" : "Expand all"}
            </button>
          </div>
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <PeopleHead admin={admin} />
            </thead>
            <tbody>
              {p.map((x) => (
                <PersonRows key={x.assignmentId} p={x} admin={admin} open={open.has(x.assignmentId)} toggle={() => toggle(x.assignmentId)} indent={false} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Every client, each opening to the people deployed there (admin Clients page). */
export function ClientsTable({ clients }: { clients: ClientRow[] }) {
  const [q, setQ] = useState("");
  const [showEmpty, setShowEmpty] = useState(true);
  const [openClients, setOpenClients] = useState<Set<string>>(new Set());
  const [openPeople, setOpenPeople] = useState<Set<string>>(new Set());

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return clients
      .filter((c) => showEmpty || c.people.length > 0)
      .map((c) => {
        if (!term) return c;
        const clientHit = [c.name, c.company ?? "", c.email].some((s) => s.toLowerCase().includes(term));
        const people = clientHit
          ? c.people
          : c.people.filter((p) => [p.name, p.role, ...p.functions].some((s) => s.toLowerCase().includes(term)));
        return clientHit || people.length ? { ...c, people } : null;
      })
      .filter((c): c is ClientRow => c !== null);
  }, [clients, q, showEmpty]);

  const searching = q.trim().length > 0;
  const all = shown.flatMap((c) => c.people);
  const total = (f: (c: ClientRow) => number) => shown.reduce((s, c) => s + f(c), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Kpi label="Clients" value={String(shown.filter((c) => c.people.length).length)} sub={`${shown.length} total`} />
        <Kpi label="People deployed" value={String(all.length)} />
        <Kpi label="Working now" value={String(all.filter((p) => p.status === "working" || p.status === "break").length)} />
        <Kpi label="Hours this week" value={hrs(total((c) => c.weekMins))} />
        <Kpi label="Est. monthly billing" value={money(total((c) => c.estMonthlyCents))} sub="scheduled hrs × bill rate" />
        <Kpi label="Balance due" value={money(total((c) => c.balanceDueCents))} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search client, person, role or function"
          className="w-full rounded-md border border-ink-900/15 bg-white px-3 py-2 text-sm sm:w-80"
        />
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={showEmpty} onChange={(e) => setShowEmpty(e.target.checked)} />
          Show clients with no one deployed
        </label>
        <button
          type="button"
          onClick={() => setOpenClients(openClients.size ? new Set() : new Set(shown.map((c) => c.id)))}
          className="ml-auto text-sm font-medium text-brand-600"
        >
          {openClients.size ? "Collapse all" : "Expand all"}
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-ink-900/10 bg-white">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="bg-ink-900/[0.03]">
              <th className={th}>Client</th>
              <th className={th}>People</th>
              <th className={th}>Roles</th>
              <th className={`${th} text-right`}>Week</th>
              <th className={`${th} text-right`}>Month</th>
              <th className={`${th} text-right`}>Est./mo</th>
              <th className={`${th} text-right`}>Balance</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-ink-700">
                  {searching ? "Nothing matches that search." : "No clients yet."}
                </td>
              </tr>
            )}
            {shown.map((c) => {
              const open = openClients.has(c.id) || (searching && c.people.length > 0);
              return (
                <Fragment key={c.id}>
                  <tr
                    className={`cursor-pointer border-t border-ink-900/10 hover:bg-brand-50/40 ${open ? "bg-brand-50/30" : ""}`}
                    onClick={() => setOpenClients((s) => flipSet(s, c.id))}
                  >
                    <td className={td}>
                      <div className="flex items-center gap-2.5">
                        <Chevron open={open} />
                        <div className="min-w-0">
                          <p className="font-semibold text-ink-900">{c.company || c.name}</p>
                          <p className="truncate text-xs text-ink-700">
                            {c.company ? `${c.name} · ` : ""}
                            {c.tzAbbr}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={td}>
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2">
                          {c.people.slice(0, 4).map((p) => (
                            <Avatar key={p.assignmentId} p={p} dot={false} size="h-7 w-7 text-[10px] ring-2 ring-white" />
                          ))}
                        </div>
                        <span className="tabular-nums text-ink-900">{c.people.length}</span>
                        {c.workingNow > 0 && <span className="text-xs text-green-700">{c.workingNow} on</span>}
                      </div>
                    </td>
                    <td className={td}>
                      <div className="flex max-w-xs flex-wrap gap-1">
                        {c.roles.slice(0, 3).map((r) => (
                          <span key={r} className="rounded-full border border-ink-900/10 px-2 py-0.5 text-xs text-ink-900">
                            {r}
                          </span>
                        ))}
                        {c.roles.length > 3 && <span className="text-xs text-ink-700">+{c.roles.length - 3}</span>}
                        {c.roles.length === 0 && <span className="text-xs text-amber-700">No one deployed</span>}
                      </div>
                    </td>
                    <td className={`${td} text-right tabular-nums`}>{hrs(c.weekMins)}</td>
                    <td className={`${td} text-right tabular-nums`}>{hrs(c.monthMins)}</td>
                    <td className={`${td} text-right tabular-nums`}>{money(c.estMonthlyCents)}</td>
                    <td className={`${td} text-right tabular-nums ${c.balanceDueCents > 0 ? "font-semibold text-ink-900" : "text-ink-700"}`}>
                      {money(c.balanceDueCents)}
                    </td>
                    <td className={`${td} text-right`}>
                      <Link href={`/admin/clients/${c.id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-brand-600">
                        Open
                      </Link>
                    </td>
                  </tr>
                  {open && (
                    <tr>
                      <td colSpan={8} className="p-0">
                        {c.people.length === 0 ? (
                          <p className="bg-paper/60 px-12 py-3 text-sm text-ink-700">
                            No one deployed. Assign people from their page under Staff.
                          </p>
                        ) : (
                          <table className="w-full text-sm">
                            <thead className="[&_th]:pl-3 [&_th:first-child]:pl-12">
                              <PeopleHead admin />
                            </thead>
                            <tbody>
                              {c.people.map((p) => (
                                <PersonRows
                                  key={p.assignmentId}
                                  p={p}
                                  admin
                                  indent
                                  open={openPeople.has(p.assignmentId)}
                                  toggle={() => setOpenPeople((s) => flipSet(s, p.assignmentId))}
                                />
                              ))}
                            </tbody>
                          </table>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

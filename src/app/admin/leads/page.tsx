import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { COMPANY_TIMEZONE, fmtDate } from "@/lib/time";
import type { IntakeRole } from "@/lib/roles";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "NEW", label: "New" },
  { key: "REVIEWED", label: "In talks" },
  { key: "CONVERTED", label: "Signed" },
  { key: "CLOSED", label: "Closed" }
] as const;
const TYPES = [
  { key: "all", label: "All" },
  { key: "quotes", label: "Quote requests" },
  { key: "forms", label: "Onboarding forms" }
] as const;

type Status = (typeof TABS)[number]["key"];
type Row = {
  id: string;
  href: string;
  kind: "Quote request" | "Onboarding form";
  at: Date;
  title: string;
  who: string;
  need: string;
  phone: string | null;
  email: string;
  source: string | null;
};

function sourceOf(src: unknown): string | null {
  if (!src || typeof src !== "object") return null;
  const s = src as Record<string, string | undefined>;
  if (s.utm_source) return [s.utm_source, s.utm_campaign].filter(Boolean).join(" / ");
  if (s.fbclid) return "facebook ad";
  if (s.li_fat_id) return "linkedin ad";
  return s.referrer ? s.referrer.replace(/^www\./, "") : null;
}

export default async function LeadsPage({ searchParams }: { searchParams: { tab?: string; type?: string } }) {
  const tab: Status = TABS.find((t) => t.key === searchParams.tab)?.key ?? "NEW";
  const type = TYPES.find((t) => t.key === searchParams.type)?.key ?? "all";

  const [leads, intakes, counts] = await Promise.all([
    type === "forms" ? [] : prisma.lead.findMany({ where: { status: tab }, orderBy: { createdAt: "desc" }, take: 200 }),
    type === "quotes" ? [] : prisma.clientIntake.findMany({ where: { status: tab }, orderBy: { createdAt: "desc" }, take: 200 }),
    Promise.all(
      TABS.map(async (t) => {
        const [a, b] = await Promise.all([
          type === "forms" ? 0 : prisma.lead.count({ where: { status: t.key } }),
          type === "quotes" ? 0 : prisma.clientIntake.count({ where: { status: t.key } })
        ]);
        return [t.key, a + b] as const;
      })
    ).then((r) => Object.fromEntries(r) as Record<Status, number>)
  ]);

  const rows: Row[] = [
    ...leads.map((l) => ({
      id: l.id,
      href: `/admin/leads/${l.id}`,
      kind: "Quote request" as const,
      at: l.createdAt,
      title: l.name || l.email,
      who: [l.businessType, l.timezone].filter(Boolean).join(" · "),
      need: [l.resourcesNeeded && `${l.resourcesNeeded} people`, l.hoursPerWeek && `${l.hoursPerWeek} hrs/wk`, l.requirements]
        .filter(Boolean)
        .join(" · "),
      phone: l.phone,
      email: l.email,
      source: sourceOf(l.source)
    })),
    ...intakes.map((i) => {
      const roles = i.roles as unknown as IntakeRole[];
      const people = roles.reduce((n, r) => n + r.headcount, 0);
      return {
        id: i.id,
        href: `/admin/intakes/${i.id}`,
        kind: "Onboarding form" as const,
        at: i.createdAt,
        title: i.companyName,
        who: [i.contactName, i.industry, i.startDate && `start: ${i.startDate}`].filter(Boolean).join(" · "),
        need: `${people} ${people === 1 ? "person" : "people"}: ${roles.map((r) => `${r.headcount} × ${r.roleLabel}`).join(", ")}`,
        phone: i.phone,
        email: i.email,
        source: sourceOf(i.source) ?? i.heardFrom
      };
    })
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const link = (p: { tab?: string; type?: string }) => `/admin/leads?tab=${p.tab ?? tab}&type=${p.type ?? type}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Leads</h1>
        <p className="mt-1 text-sm text-ink-700">
          Quote requests from the contact form and onboarding forms, until they sign. Onboarding form link for prospects:{" "}
          <Link href="/onboarding" target="_blank" className="font-medium text-brand-600">
            talntstaffing.com/onboarding
          </Link>
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={link({ tab: t.key })}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                t.key === tab ? "bg-ink-900 text-white" : "border border-ink-900/10 bg-white text-ink-700"
              }`}
            >
              {t.label} <span className="opacity-70">{counts[t.key]}</span>
            </Link>
          ))}
        </div>
        <div className="flex rounded-md border border-ink-900/10 bg-white p-0.5 text-sm">
          {TYPES.map((t) => (
            <Link
              key={t.key}
              href={link({ type: t.key })}
              className={`rounded px-3 py-1 font-medium ${t.key === type ? "bg-brand-600 text-white" : "text-ink-700 hover:text-ink-900"}`}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-ink-900/10 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-ink-900/[0.03] text-left text-xs font-semibold uppercase tracking-wide text-ink-700">
            <tr>
              <th className="px-4 py-2.5">Lead</th>
              <th className="px-4 py-2.5">What they need</th>
              <th className="px-4 py-2.5">Contact</th>
              <th className="px-4 py-2.5">Source</th>
              <th className="px-4 py-2.5 text-right">Received</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-ink-700">
                  Nothing here.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-ink-900/10 align-top hover:bg-brand-50/40">
                <td className="px-4 py-3">
                  <Link href={r.href} className="font-semibold text-ink-900 hover:text-brand-600">
                    {r.title}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-700">
                    <span
                      className={`rounded px-1.5 py-0.5 font-medium ${
                        r.kind === "Onboarding form" ? "bg-brand-50 text-brand-700" : "bg-ink-900/[0.05] text-ink-900"
                      }`}
                    >
                      {r.kind}
                    </span>
                    {r.who}
                  </div>
                </td>
                <td className="max-w-sm px-4 py-3 text-ink-900">
                  <p className="line-clamp-2">{r.need || "—"}</p>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {r.phone && (
                    <a href={`tel:${r.phone}`} className="block font-medium text-brand-600">
                      {r.phone}
                    </a>
                  )}
                  <a href={`mailto:${r.email}`} className="block text-xs text-ink-700 hover:text-brand-600">
                    {r.email}
                  </a>
                </td>
                <td className="px-4 py-3 text-xs text-ink-700">{r.source ?? "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-ink-700">{fmtDate(r.at, COMPANY_TIMEZONE)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

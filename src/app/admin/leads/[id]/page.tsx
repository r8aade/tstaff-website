import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { COMPANY_TIMEZONE, fmtDateTime } from "@/lib/time";
import { IntakeStatusForm } from "@/components/admin/forms";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 py-1.5">
      <dt className="text-ink-700">{label}</dt>
      <dd className="min-w-0 break-words text-ink-900">{children || "—"}</dd>
    </div>
  );
}

export default async function LeadDetail({ params }: { params: { id: string } }) {
  const l = await prisma.lead.findUnique({ where: { id: params.id } });
  if (!l) notFound();
  const src = (l.source ?? {}) as Record<string, string | undefined>;
  const newClient = new URLSearchParams({ name: l.name ?? "", email: l.email, phone: l.phone ?? "", tz: l.timezone });

  return (
    <div className="space-y-6">
      <Link href="/admin/leads?type=quotes" className="text-sm text-brand-600">
        ← All leads
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">{l.name || l.email}</h1>
          <p className="mt-1 text-sm text-ink-700">Quote request · {fmtDateTime(l.createdAt, COMPANY_TIMEZONE)} Talnt time</p>
        </div>
        <Link
          href={`/admin/clients/new?${newClient}`}
          className="rounded-md border border-ink-900/15 bg-white px-4 py-2 text-sm font-semibold text-ink-900 hover:bg-ink-900/5"
        >
          Make them a client →
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <section className="rounded-lg border border-ink-900/10 bg-white p-6">
            <h2 className="font-semibold text-ink-900">Request</h2>
            <dl className="mt-3 divide-y divide-ink-900/5 text-sm">
              <Row label="Phone">{l.phone && <a href={`tel:${l.phone}`} className="font-medium text-brand-600">{l.phone}</a>}</Row>
              <Row label="Email"><a href={`mailto:${l.email}`} className="font-medium text-brand-600">{l.email}</a></Row>
              <Row label="Business">{l.businessType}</Row>
              <Row label="People needed">{l.resourcesNeeded}</Row>
              <Row label="Hours / week">{l.hoursPerWeek}</Row>
              <Row label="Timezone">{l.timezone}</Row>
              <Row label="Requirements"><span className="whitespace-pre-wrap">{l.requirements}</span></Row>
            </dl>
          </section>
          <section className="rounded-lg border border-ink-900/10 bg-white p-6">
            <h2 className="font-semibold text-ink-900">Where they came from</h2>
            <dl className="mt-3 divide-y divide-ink-900/5 text-sm">
              <Row label="Source">{[src.utm_source, src.utm_medium].filter(Boolean).join(" / ")}</Row>
              <Row label="Campaign">{src.utm_campaign}</Row>
              <Row label="Ad click">{src.fbclid ? "Facebook" : src.li_fat_id ? "LinkedIn" : ""}</Row>
              <Row label="Landing page">{src.landing_page}</Row>
              <Row label="Referrer">{src.referrer}</Row>
            </dl>
          </section>
        </div>
        <section className="h-fit rounded-lg border border-ink-900/10 bg-white p-6">
          <h2 className="mb-3 font-semibold text-ink-900">Follow-up</h2>
          <IntakeStatusForm id={l.id} status={l.status} adminNote={l.adminNote ?? ""} kind="lead" />
        </section>
      </div>
    </div>
  );
}

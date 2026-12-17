import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AGREEMENT_KEYS, CLIENT_AGREEMENT_KEYS, getAgreement, type Agreement } from "@/lib/agreements";
import { COMPANY_TIMEZONE, fmtDateTime } from "@/lib/time";
import AgreementEditor from "@/components/admin/AgreementEditor";

export const dynamic = "force-dynamic";

type Sig = { id: string; who: string; agreementKey: string; version: number; signedAt: Date; href: string | null };

function StatusCell({ agreement, sig }: { agreement: Agreement; sig: Sig | undefined }) {
  if (!sig) return <span className="text-ink-700">Not signed</span>;
  const current = sig.version === agreement.version;
  return (
    <span className={current ? "text-green-700" : "text-amber-700"}>
      {current ? "Signed" : `Signed v${sig.version}, needs v${agreement.version}`} ·{" "}
      {sig.href ? (
        <a href={sig.href} target="_blank" rel="noopener" className="underline">
          {fmtDateTime(sig.signedAt, COMPANY_TIMEZONE)}
        </a>
      ) : (
        fmtDateTime(sig.signedAt, COMPANY_TIMEZONE)
      )}
    </span>
  );
}

function SignTable({
  people,
  agreements,
  sigs,
  label,
  empty
}: {
  people: { id: string; name: string; sub?: string | null; href: string }[];
  agreements: Agreement[];
  sigs: Sig[];
  label: string;
  empty: string;
}) {
  return (
    <section className="overflow-x-auto rounded-lg border border-ink-900/10 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-ink-900/[0.03] text-left text-xs uppercase tracking-wide text-ink-700">
          <tr>
            <th className="px-4 py-2">{label}</th>
            {agreements.map((a) => (
              <th key={a.key} className="px-4 py-2">{a.title}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-900/10">
          {people.length === 0 && (
            <tr><td colSpan={agreements.length + 1} className="px-4 py-3 text-ink-700">{empty}</td></tr>
          )}
          {people.map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-2">
                <Link href={p.href} className="font-medium text-ink-900 hover:text-brand-600">{p.name}</Link>
                {p.sub && <div className="text-xs text-ink-700">{p.sub}</div>}
              </td>
              {agreements.map((a) => (
                <td key={a.key} className="px-4 py-2">
                  <StatusCell agreement={a} sig={sigs.find((s) => s.who === p.id && s.agreementKey === a.key)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default async function AgreementsPage({ searchParams }: { searchParams: { tab?: string } }) {
  const tab = searchParams.tab === "staff" ? "staff" : "clients";

  let body: React.ReactNode;
  let agreements: Agreement[];

  if (tab === "clients") {
    const [list, clients, signatures] = await Promise.all([
      Promise.all(CLIENT_AGREEMENT_KEYS.map((k) => getAgreement(k))),
      prisma.user.findMany({
        where: { role: "CLIENT", isInternal: false },
        select: { id: true, name: true, email: true, companyName: true },
        orderBy: { createdAt: "asc" }
      }),
      prisma.clientSignature.findMany({
        select: { id: true, userId: true, agreementKey: true, version: true, signedAt: true },
        orderBy: { signedAt: "desc" }
      })
    ]);
    agreements = list;
    body = (
      <SignTable
        label="Client"
        empty="No clients yet."
        agreements={list}
        people={clients.map((c) => ({
          id: c.id,
          name: c.companyName || c.name || c.email,
          sub: c.companyName ? c.name : null,
          href: `/admin/clients/${c.id}`
        }))}
        sigs={signatures.map((s) => ({ ...s, who: s.userId, href: `/api/client-agreements/${s.id}` }))}
      />
    );
  } else {
    const [list, employees, signatures] = await Promise.all([
      Promise.all(AGREEMENT_KEYS.map((k) => getAgreement(k))),
      prisma.employee.findMany({
        where: { status: "ACTIVE", archivedAt: null },
        include: { user: { select: { name: true, email: true } } },
        orderBy: { createdAt: "asc" }
      }),
      prisma.signature.findMany({
        select: { id: true, employeeId: true, agreementKey: true, version: true, signedAt: true, documentId: true },
        orderBy: { signedAt: "desc" }
      })
    ]);
    agreements = list;
    body = (
      <SignTable
        label="Staff"
        empty="No active staff."
        agreements={list}
        people={employees.map((e) => ({ id: e.id, name: e.user.name || e.user.email, href: `/admin/employees/${e.id}` }))}
        sigs={signatures.map((s) => ({
          ...s,
          who: s.employeeId,
          href: s.documentId ? `/api/documents/${s.documentId}` : null
        }))}
      />
    );
  }

  const tabClass = (on: boolean) =>
    on ? "border-b-2 border-brand-600 pb-2 font-semibold text-ink-900" : "pb-2 text-ink-700 hover:text-ink-900";

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Agreements</h1>
        <p className="mt-1 text-sm text-ink-700">
          {tab === "clients"
            ? "Clients read and sign these in their portal before their team starts: the service agreement and the billing and cancellation policy. Each signature saves a PDF with the Talnt logo."
            : "Staff read and sign these in the Talnt app under Getting started: contractor agreement, NDA and staff handbook. Each signature saves a PDF to their documents and checks off the step."}{" "}
          Have a lawyer review the text before relying on it.
        </p>
        <nav className="mt-4 flex gap-6 border-b border-ink-900/10 text-sm">
          <Link href="/admin/agreements" className={tabClass(tab === "clients")}>Client agreements</Link>
          <Link href="/admin/agreements?tab=staff" className={tabClass(tab === "staff")}>Staff agreements</Link>
        </nav>
      </div>

      {body}

      {agreements.map((a) => (
        <AgreementEditor
          key={a.key}
          agreementKey={a.key}
          title={a.title}
          body={a.body}
          version={a.version}
          updatedAt={a.updatedAt ? fmtDateTime(a.updatedAt, COMPANY_TIMEZONE) : null}
        />
      ))}
    </div>
  );
}

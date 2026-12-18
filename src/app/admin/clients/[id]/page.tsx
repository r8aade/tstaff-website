import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getClientSummary, formatCents } from "@/lib/billing";
import AddHoursForm from "@/components/AddHoursForm";
import { TeamTable } from "@/components/DeploymentTable";
import { AssignmentRoleForm } from "@/components/admin/forms";
import { getDeployments } from "@/lib/deployments";
import { COMPANY_TIMEZONE, fmtCalendarDate, fmtDate, tzLabel, ymdInTz } from "@/lib/time";
import { getClientAgreementStatus } from "@/lib/clientAgreements";
import NewClientForm from "@/components/NewClientForm";
import { ClientDaysOff, ClientFiles } from "@/components/admin/ClientMaterials";
import { parseClientTeam } from "@/lib/clientProfile";

export default async function ClientDetailPage({ params }: { params: { id: string } }) {
  const client = await prisma.user.findUnique({ where: { id: params.id } });
  if (!client || client.role !== "CLIENT") notFound();

  const [{ entries, payments, totalHours, balanceDueCents }, [deployed], assignments, agreements] = await Promise.all([
    getClientSummary(client.id),
    getDeployments({ clientId: client.id, admin: true }),
    prisma.assignment.findMany({
      where: { clientId: client.id, active: true, employee: { archivedAt: null } },
      include: { employee: { include: { user: true } } },
      orderBy: { startDate: "asc" }
    }),
    getClientAgreementStatus(client.id)
  ]);
  const [files, daysOff] = await Promise.all([
    prisma.clientFile.findMany({
      where: { clientId: client.id },
      select: { id: true, kind: true, title: true, note: true, fileName: true, size: true, createdAt: true, uploadedBy: { select: { name: true } } },
      orderBy: { createdAt: "desc" }
    }),
    prisma.clientDayOff.findMany({ where: { clientId: client.id }, orderBy: { startDate: "asc" } })
  ]);
  const team = parseClientTeam(client.clientTeam, client.timezone);
  const today = ymdInTz(new Date(), client.timezone);

  return (
    <div>
      <Link href="/admin/clients" className="text-sm text-brand-600">
        &larr; Back to clients
      </Link>
      <div className="mt-2 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">{client.name}</h1>
          <p className="text-sm text-ink-700">
            {client.email} {client.companyName ? `· ${client.companyName}` : ""} ·{" "}
            {formatCents(client.hourlyRateCents)}/hr · {tzLabel(client.timezone)} time
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-ink-700">Balance Due</p>
          <p className="text-xl font-bold text-ink-900">{formatCents(balanceDueCents)}</p>
        </div>
      </div>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-ink-900/10 bg-white p-5 text-sm">
          <h2 className="font-semibold text-ink-900">Company</h2>
          <dl className="mt-2 space-y-1">
            <div><dt className="inline text-ink-700">Name: </dt><dd className="inline">{client.companyName || "—"}</dd></div>
            <div><dt className="inline text-ink-700">Address: </dt><dd className="inline whitespace-pre-line">{client.companyAddress || "—"}</dd></div>
            <div>
              <dt className="inline text-ink-700">Phone: </dt>
              <dd className="inline">{client.companyPhone ? <a href={`tel:${client.companyPhone}`} className="text-brand-600">{client.companyPhone}</a> : "—"}</dd>
            </div>
            <div>
              <dt className="inline text-ink-700">Timezones: </dt>
              <dd className="inline">
                {client.multiTimezone
                  ? Array.from(new Set([client.timezone, ...team.map((m) => m.timezone)])).map(tzLabel).join(", ")
                  : `${tzLabel(client.timezone)} only`}
              </dd>
            </div>
          </dl>
          <h2 className="mt-4 font-semibold text-ink-900">Main contact</h2>
          <p className="mt-1">
            {client.name}
            {client.contactTitle ? `, ${client.contactTitle}` : ""}
            <br />
            <a href={`mailto:${client.email}`} className="text-brand-600">{client.email}</a>
            {client.contactPhone && (
              <>
                {" · "}
                <a href={`tel:${client.contactPhone}`} className="text-brand-600">{client.contactPhone}</a>
              </>
            )}
          </p>
        </div>
        <div className="rounded-lg border border-ink-900/10 bg-white p-5 text-sm">
          <h2 className="font-semibold text-ink-900">Client team</h2>
          <p className="text-xs text-ink-700">People our staff work with. Staff on this client see this in their app.</p>
          {team.length === 0 ? (
            <p className="mt-3 text-ink-700">No one added yet. Use Edit client details below.</p>
          ) : (
            <ul className="mt-2 divide-y divide-ink-900/10">
              {team.map((m, i) => (
                <li key={i} className="py-2">
                  <span className="font-medium text-ink-900">{m.name || m.email}</span>
                  {m.title && <span className="text-ink-700">, {m.title}</span>}
                  {client.multiTimezone && <span className="text-ink-700"> · {tzLabel(m.timezone)}</span>}
                  <br />
                  {m.email && <a href={`mailto:${m.email}`} className="text-brand-600">{m.email}</a>}
                  {m.email && m.phone && " · "}
                  {m.phone && <a href={`tel:${m.phone}`} className="text-brand-600">{m.phone}</a>}
                  {m.notes && <p className="text-ink-700">{m.notes}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <details className="mt-4 rounded-lg border border-ink-900/10 bg-white px-5 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-brand-600">Edit client details</summary>
        <NewClientForm
          clientId={client.id}
          initial={{
            name: client.name,
            email: client.email,
            contactTitle: client.contactTitle ?? "",
            contactPhone: client.contactPhone ?? "",
            companyName: client.companyName ?? "",
            companyAddress: client.companyAddress ?? "",
            companyPhone: client.companyPhone ?? "",
            hourlyRate: (client.hourlyRateCents / 100).toFixed(2),
            timezone: client.timezone,
            multiTimezone: client.multiTimezone,
            clientTeam: team
          }}
        />
      </details>

      <section className="mt-6 rounded-lg border border-ink-900/10 bg-white p-5">
        <h2 className="font-semibold text-ink-900">Client files and notices</h2>
        <p className="mb-4 text-xs text-ink-700">Documents, notices and schedules the client gives us. Staff on this client can see and open these.</p>
        <ClientFiles
          clientId={client.id}
          files={files.map((f) => ({
            id: f.id,
            kind: f.kind,
            title: f.title,
            note: f.note,
            fileName: f.fileName,
            size: f.size,
            added: fmtDate(f.createdAt, COMPANY_TIMEZONE),
            by: f.uploadedBy.name
          }))}
        />
      </section>

      <section className="mt-6 rounded-lg border border-ink-900/10 bg-white p-5">
        <h2 className="font-semibold text-ink-900">Holidays and vacations</h2>
        <p className="mb-4 text-xs text-ink-700">Days the client&apos;s office, or someone on their team, is off. Dates are in the client&apos;s timezone. Staff on this client see these, and get a note on their clock screen on the day.</p>
        <ClientDaysOff
          clientId={client.id}
          people={[client.name, ...team.map((m) => m.name)].filter(Boolean)}
          days={daysOff.map((d) => ({
            id: d.id,
            startDate: d.startDate,
            endDate: d.endDate,
            label: d.label,
            person: d.person,
            past: d.endDate < today
          }))}
        />
      </section>

      <section className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-ink-900/10 bg-white px-4 py-3 text-sm">
        <span className="font-semibold text-ink-900">Agreements</span>
        {agreements.map(({ agreement, signature, current }) => (
          <span key={agreement.key} className={current ? "text-green-700" : "text-amber-700"}>
            {agreement.title}:{" "}
            {current && signature ? (
              <a href={`/api/client-agreements/${signature.id}`} target="_blank" rel="noopener" className="underline">
                signed {fmtDate(signature.signedAt, COMPANY_TIMEZONE)}
              </a>
            ) : signature ? (
              "needs the new version"
            ) : (
              "not signed"
            )}
          </span>
        ))}
        <Link href="/admin/agreements" className="ml-auto text-brand-600">Edit text</Link>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-ink-900">People deployed</h2>
        {deployed && <TeamTable client={deployed} admin />}
      </section>

      {assignments.length > 0 && (
        <section className="mt-6 rounded-lg border border-ink-900/10 bg-white p-6">
          <h2 className="font-semibold text-ink-900">Roles and functions</h2>
          <p className="text-xs text-ink-700">What each person does for {client.companyName || client.name}. The client sees this on their dashboard.</p>
          <ul className="mt-3 divide-y divide-ink-900/10">
            {assignments.map((a) => (
              <li key={a.id} className="py-2.5 text-sm">
                <Link href={`/admin/employees/${a.employeeId}`} className="font-medium text-ink-900 hover:text-brand-600">
                  {a.employee.user.name}
                </Link>
                <AssignmentRoleForm id={a.id} role={a.role ?? ""} functions={a.functions ?? ""} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-2 text-xs text-ink-700">
        Assign people from their page under <Link href="/admin/employees" className="text-brand-600">Staff</Link>.
      </p>

      <div className="mt-8 rounded-lg border border-ink-900/10 bg-white p-6">
        <h2 className="font-semibold text-ink-900">Log Hours Manually</h2>
        <div className="mt-4">
          <AddHoursForm userId={client.id} />
        </div>
      </div>

      <div className="mt-8">
        <h2 className="text-lg font-semibold text-ink-900">Hours ({totalHours.toFixed(2)} total)</h2>
        <div className="mt-4 overflow-hidden rounded-lg border border-ink-900/10 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-ink-900/[0.03] text-left text-ink-700">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Hours</th>
                <th className="px-4 py-3 font-medium">Rate</th>
                <th className="px-4 py-3 font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-ink-700">
                    No hours logged yet.
                  </td>
                </tr>
              ) : (
                entries.map((e) => (
                  <tr key={e.id} className="border-t border-ink-900/10">
                    <td className="whitespace-nowrap px-4 py-3">{fmtCalendarDate(e.date)}</td>
                    <td className="px-4 py-3">{e.description ?? "—"}</td>
                    <td className="px-4 py-3">{e.hours.toFixed(2)}</td>
                    <td className="px-4 py-3">{formatCents(e.rateCentsAtLog)}/hr</td>
                    <td className="px-4 py-3">{formatCents(Math.round(e.hours * e.rateCentsAtLog))}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-8">
        <h2 className="text-lg font-semibold text-ink-900">Payments</h2>
        <div className="mt-4 overflow-hidden rounded-lg border border-ink-900/10 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-ink-900/[0.03] text-left text-ink-700">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-ink-700">
                    No payments yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="border-t border-ink-900/10">
                    <td className="px-4 py-3">{new Date(p.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">{p.type === "ONE_TIME" ? "One-time" : "Subscription"}</td>
                    <td className="px-4 py-3">{formatCents(p.amountCents)}</td>
                    <td className="px-4 py-3 capitalize">{p.status.toLowerCase()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

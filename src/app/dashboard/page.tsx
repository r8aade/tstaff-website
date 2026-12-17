import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getClientSummary, formatCents } from "@/lib/billing";
import PayButtons from "@/components/PayButtons";
import { TeamTable } from "@/components/DeploymentTable";
import { getDeployments } from "@/lib/deployments";
import { fmtCalendarDate } from "@/lib/time";
import Link from "next/link";
import { getClientAgreementStatus } from "@/lib/clientAgreements";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const [{ entries, payments, totalHours, balanceDueCents }, [team], agreements] = await Promise.all([
    getClientSummary(userId),
    getDeployments({ clientId: userId, admin: false }),
    getClientAgreementStatus(userId)
  ]);
  const toSign = agreements.filter((a) => !a.current);

  return (
    <div>
      {toSign.length > 0 && (
        <div className="mb-8 rounded-lg border border-brand-200 bg-brand-50 p-5">
          <h2 className="font-semibold text-ink-900">Getting started with Talnt</h2>
          <p className="mt-1 text-sm text-ink-700">
            Please read and sign {toSign.length === 1 ? "this agreement" : `these ${toSign.length} agreements`} so your team can start.
            It takes about 5 minutes.
          </p>
          <ul className="mt-3 space-y-2">
            {toSign.map((a) => (
              <li key={a.agreement.key}>
                <Link href={`/dashboard/sign/${a.agreement.key}`} className="font-medium text-brand-700 underline">
                  {a.agreement.title}
                </Link>
                {a.signature && <span className="text-sm text-ink-700"> (updated, please sign again)</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <h1 className="text-2xl font-bold text-ink-900">Your Team</h1>
      <p className="mt-1 text-sm text-ink-700">Everyone Talnt has deployed for you: their role, what they do, and their hours.</p>

      {team && (
        <div className="mt-6">
          <TeamTable client={team} />
        </div>
      )}

      <h2 className="mt-12 text-lg font-semibold text-ink-900">Billing</h2>

      <div className="mt-4 grid gap-6 sm:grid-cols-3">
        <div className="rounded-lg border border-ink-900/10 bg-white p-6">
          <p className="text-sm text-ink-700">Total Hours Logged</p>
          <p className="mt-1 text-2xl font-bold text-ink-900">{totalHours.toFixed(2)}</p>
        </div>
        <div className="rounded-lg border border-ink-900/10 bg-white p-6">
          <p className="text-sm text-ink-700">Balance Due</p>
          <p className="mt-1 text-2xl font-bold text-ink-900">{formatCents(balanceDueCents)}</p>
        </div>
        <div className="rounded-lg border border-ink-900/10 bg-white p-6 sm:col-span-1">
          <p className="mb-2 text-sm text-ink-700">Payments</p>
          <PayButtons balanceDueCents={balanceDueCents} />
        </div>
      </div>


      <div className="mt-10">
        <h2 className="text-lg font-semibold text-ink-900">Hours</h2>
        <div className="mt-4 overflow-x-auto rounded-lg border border-ink-900/10 bg-white">
          <table className="w-full min-w-[560px] text-sm">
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

      <div className="mt-10">
        <h2 className="text-lg font-semibold text-ink-900">Payment History</h2>
        <div className="mt-4 overflow-x-auto rounded-lg border border-ink-900/10 bg-white">
          <table className="w-full min-w-[560px] text-sm">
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

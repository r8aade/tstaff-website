import Link from "next/link";
import WorkingNow from "@/components/admin/WorkingNow";
import { ClientsTable } from "@/components/DeploymentTable";
import { getDeployments } from "@/lib/deployments";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const clients = await getDeployments({ admin: true });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Clients</h1>
          <p className="mt-1 text-sm text-ink-700">
            Open a client to see everyone deployed there. Open a person for what they do, their schedule and last 7 days.
          </p>
        </div>
        <Link href="/admin/clients/new" className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          + New client
        </Link>
      </div>
      <ClientsTable clients={clients} />
      <WorkingNow />
    </div>
  );
}

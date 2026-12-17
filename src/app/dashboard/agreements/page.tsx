import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientAgreementStatus } from "@/lib/clientAgreements";
import ClientAgreementsList from "@/components/ClientAgreementsList";

export const dynamic = "force-dynamic";

export default async function ClientAgreementsPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;
  const [items, user] = await Promise.all([
    getClientAgreementStatus(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } })
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Agreements</h1>
        <p className="mt-1 text-sm text-ink-700">
          Your service agreement with Talnt Staffing. Sign each one online; a signed PDF copy is kept here for you.
        </p>
      </div>
      <ClientAgreementsList items={items} tz={user?.timezone ?? "America/Chicago"} />
    </div>
  );
}

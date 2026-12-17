import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAgreement, isClientAgreementKey } from "@/lib/agreements";
import AgreementText from "@/components/AgreementText";
import SignaturePad from "@/components/employee/SignaturePad";

export const dynamic = "force-dynamic";

export default async function ClientSignPage({ params }: { params: { key: string } }) {
  if (!isClientAgreementKey(params.key)) notFound();
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;
  const [agreement, user] = await Promise.all([
    getAgreement(params.key),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, companyName: true } })
  ]);
  const signed = await prisma.clientSignature.findFirst({
    where: { userId, agreementKey: params.key, version: agreement.version },
    select: { id: true, signerName: true, signerTitle: true },
    orderBy: { signedAt: "desc" }
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/dashboard/agreements" className="text-sm font-medium text-brand-600">&larr; All agreements</Link>
      <AgreementText title={agreement.title} body={agreement.body} />
      {signed ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          Signed by <strong>{signed.signerName}</strong>
          {signed.signerTitle ? `, ${signed.signerTitle}` : ""}.{" "}
          <a href={`/api/client-agreements/${signed.id}`} target="_blank" rel="noopener" className="font-medium underline">
            Open the signed copy
          </a>
        </div>
      ) : (
        <SignaturePad
          agreementKey={agreement.key}
          version={agreement.version}
          defaultName={user?.name ?? ""}
          signer="client"
          companyName={user?.companyName ?? undefined}
        />
      )}
    </div>
  );
}

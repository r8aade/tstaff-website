import { prisma } from "@/lib/prisma";
import { CLIENT_AGREEMENT_KEYS, getAgreement, type Agreement } from "@/lib/agreements";

export type ClientAgreementStatus = {
  agreement: Agreement;
  /** Latest signature of this agreement by the client, any version. */
  signature: { id: string; version: number; signedAt: Date; signerName: string } | null;
  /** Signed the current version. */
  current: boolean;
};

/** Each client agreement with whether this client has signed its current version. */
export async function getClientAgreementStatus(userId: string): Promise<ClientAgreementStatus[]> {
  const [agreements, sigs] = await Promise.all([
    Promise.all(CLIENT_AGREEMENT_KEYS.map((k) => getAgreement(k))),
    prisma.clientSignature.findMany({
      where: { userId },
      select: { id: true, agreementKey: true, version: true, signedAt: true, signerName: true },
      orderBy: { signedAt: "desc" }
    })
  ]);
  return agreements.map((agreement) => {
    const signature = sigs.find((s) => s.agreementKey === agreement.key) ?? null;
    return { agreement, signature, current: !!signature && signature.version === agreement.version };
  });
}

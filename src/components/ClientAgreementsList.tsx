import Link from "next/link";
import type { ClientAgreementStatus } from "@/lib/clientAgreements";
import { fmtDate } from "@/lib/time";

/** Client agreements with their status and a sign / view link. Used in the client portal. */
export default function ClientAgreementsList({ items, tz }: { items: ClientAgreementStatus[]; tz: string }) {
  return (
    <ul className="divide-y divide-ink-900/10 rounded-lg border border-ink-900/10 bg-white">
      {items.map(({ agreement, signature, current }) => (
        <li key={agreement.key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="font-medium text-ink-900">{agreement.title}</p>
            <p className="text-sm text-ink-700">
              {current && signature
                ? `Signed by ${signature.signerName} on ${fmtDate(signature.signedAt, tz)}`
                : signature
                  ? "Updated since you signed. Please read and sign the new version."
                  : "Not signed yet"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {signature && (
              <a href={`/api/client-agreements/${signature.id}`} target="_blank" rel="noopener" className="text-sm font-medium text-brand-600">
                Signed copy
              </a>
            )}
            <Link
              href={`/dashboard/sign/${agreement.key}`}
              className={
                current
                  ? "rounded-md border border-ink-900/15 px-3 py-1.5 text-sm font-medium text-ink-900 hover:bg-ink-900/5"
                  : "rounded-md bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white"
              }
            >
              {current ? "Read" : "Read and sign"}
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

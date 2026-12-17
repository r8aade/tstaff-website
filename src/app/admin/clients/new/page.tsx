import Link from "next/link";
import NewClientForm from "@/components/NewClientForm";
import { TIMEZONE_OPTIONS } from "@/lib/time";

type Params = { name?: string; email?: string; company?: string; phone?: string; tz?: string };

export default function NewClientPage({ searchParams }: { searchParams: Params }) {
  // Prefilled from a lead or onboarding form; only keep a timezone we offer in the list.
  const tz = TIMEZONE_OPTIONS.find((t) => t.value === searchParams.tz || t.label === searchParams.tz)?.value;
  return (
    <div>
      <Link href="/admin/clients" className="text-sm text-brand-600">
        &larr; Back to clients
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-ink-900">New Client</h1>
      <p className="mt-1 text-sm text-ink-700">
        Give the main contact their email and temporary password so they can log in. You can edit these details later.
      </p>
      <NewClientForm
        initial={{
          name: searchParams.name ?? "",
          email: searchParams.email ?? "",
          companyName: searchParams.company ?? "",
          contactPhone: searchParams.phone ?? "",
          ...(tz ? { timezone: tz } : {})
        }}
      />
    </div>
  );
}

import { redirect } from "next/navigation";

// Onboarding forms live in Leads now, next to quote requests.
export default function IntakesPage({ searchParams }: { searchParams: { tab?: string } }) {
  redirect(`/admin/leads?type=forms${searchParams.tab ? `&tab=${searchParams.tab}` : ""}`);
}

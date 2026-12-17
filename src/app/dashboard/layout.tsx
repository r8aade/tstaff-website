import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import SignOutButton from "@/components/SignOutButton";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  return (
    <div className="min-h-screen bg-ink-900/[0.02]">
      <header className="border-b border-ink-900/10 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-lg font-bold text-ink-900">
            Talnt Staffing
          </Link>
          <div className="flex items-center gap-4">
            <nav className="flex items-center gap-4 text-sm font-medium">
              <Link href="/dashboard" className="text-ink-900 hover:text-brand-600">Your Team</Link>
              <Link href="/dashboard/agreements" className="text-ink-900 hover:text-brand-600">Agreements</Link>
            </nav>
            <span className="hidden text-sm text-ink-700 sm:inline">{session?.user?.name}</span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">{children}</main>
    </div>
  );
}

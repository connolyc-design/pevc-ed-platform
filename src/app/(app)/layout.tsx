import Link from "next/link";
import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { Wordmark } from "@/components/ui";
import { NavLinks } from "./nav-links";

// The frame (sidebar and wordmark) prerenders as a static shell. Everything
// that reads the session streams in behind a Suspense boundary, as the
// Next.js "Authentication with Cache Components" guide recommends.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-navy-900 text-white md:fixed md:inset-y-0 md:flex md:w-60 md:flex-col">
        <div className="px-6 py-5">
          <Link href="/">
            <Wordmark />
          </Link>
        </div>
        <Suspense fallback={<div className="md:flex-1" />}>
          <SidebarForUser />
        </Suspense>
      </aside>
      <main className="flex-1 px-5 py-8 md:ml-60 md:px-12 md:py-12">
        <Suspense fallback={<p className="text-sm text-ink/60">Loading…</p>}>{children}</Suspense>
      </main>
    </div>
  );
}

async function SidebarForUser() {
  const profile = await requireProfile();
  const links: { href: string; label: string; locked?: boolean }[] = [
    { href: "/", label: "Dashboard" },
    { href: "/homework", label: "Homework" },
    { href: "/resources", label: "Resources" },
    { href: "/attendance", label: "Attendance" },
    // Locked for members until an admin unlocks the historical banks.
    { href: "/historicals", label: "Historicals / bank-specific mocks", locked: profile.role === "member" },
  ];
  if (profile.role === "admin") links.push({ href: "/admin/roster", label: "Roster" });

  return (
    <>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:pb-0">
        <NavLinks links={links} />
      </nav>
      <div className="flex items-center justify-between border-t border-white/10 px-6 py-3 text-sm md:block md:py-4">
        <div className="min-w-0">
          <p className="truncate font-medium">{profile.full_name ?? profile.email}</p>
          <p className="text-xs capitalize text-slate-300">{profile.role}</p>
        </div>
        <form action="/auth/signout" method="post" className="md:mt-3">
          <button className="text-xs text-slate-300 underline-offset-4 hover:text-white hover:underline">
            Sign out
          </button>
        </form>
      </div>
    </>
  );
}

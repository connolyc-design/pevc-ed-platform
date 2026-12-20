import Link from "next/link";
import { Wordmark, buttonClass } from "@/components/ui";

export default function NotOnRosterPage() {
  return (
    <main className="flex min-h-screen flex-col bg-navy-900 text-white">
      <header className="p-6 sm:p-10">
        <Wordmark />
      </header>
      <section className="flex flex-1 flex-col items-start justify-center px-6 pb-24 sm:px-16">
        <h1 className="font-serif text-4xl font-semibold">You’re not on the roster</h1>
        <div className="mt-6 h-px w-16 bg-white/60" />
        <p className="mt-6 max-w-md text-slate-300">
          This site is for current PEVC members. If you think you should have access, ask the VP
          of Education to add your umich.edu email, then sign in again.
        </p>
        <Link href="/login" className={buttonClass("onNavyOutline", "mt-10")}>
          Back to sign in
        </Link>
      </section>
    </main>
  );
}

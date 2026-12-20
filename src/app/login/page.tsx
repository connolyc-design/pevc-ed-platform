import { Suspense } from "react";
import { Eyebrow, Wordmark, buttonClass } from "@/components/ui";
import { signInWithGoogle } from "./actions";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    // TODO: put the Ross building photo under this overlay once we have a
    // licensed or club-owned copy (CLAUDE.md > Design > Assets needed).
    <main className="relative flex min-h-screen flex-col bg-navy-900 bg-[radial-gradient(ellipse_at_top_right,#1b2f55_0%,#0f1f3d_60%)] text-white">
      <header className="p-6 sm:p-10">
        <Wordmark />
      </header>
      <section className="flex flex-1 flex-col items-start justify-center px-6 pb-24 sm:px-16">
        <Eyebrow onNavy>Stephen M. Ross School of Business</Eyebrow>
        <h1 className="mt-4 font-serif text-5xl font-semibold sm:text-6xl">PEVC Education</h1>
        <div className="mt-6 h-px w-16 bg-white/60" />
        <p className="mt-6 max-w-md text-slate-300">
          Curriculum, homework, attendance and interview practice for PEVC members.
        </p>
        <form action={signInWithGoogle} className="mt-10">
          <button type="submit" className={buttonClass("onNavy", "px-6 py-3 text-base")}>
            Sign in with Google
          </button>
        </form>
        <Suspense>
          <SignInError searchParams={searchParams} />
        </Suspense>
        <p className="mt-6 text-xs text-slate-300">Use your umich.edu account.</p>
      </section>
    </main>
  );
}

async function SignInError({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  if (!error) return null;
  return (
    <p role="alert" className="mt-4 text-sm text-white">
      Sign-in didn’t go through. Please try again.
    </p>
  );
}

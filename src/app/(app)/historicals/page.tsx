import { requireProfile } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui";

// Historical firm questions and bank-specific mocks start locked for members
// (CLAUDE.md > Historical questions start locked). The question bank itself
// arrives in Phase 2, with the lock enforced by row-level security.
export default async function HistoricalsPage() {
  const profile = await requireProfile();
  const isMember = profile.role === "member";
  return (
    <>
      <PageTitle eyebrow="Historicals" title="Historicals / bank-specific mocks" />
      <Card className="max-w-xl p-6 text-sm">
        <p className="flex items-center gap-2 font-medium text-navy-700">
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <rect x="3" y="7" width="10" height="7" rx="1" />
            <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
          </svg>
          Locked
        </p>
        <p className="mt-3 text-ink/70">
          {isMember
            ? "Past interview questions by firm and bank-specific mocks open later in the program, once the technical modules are done."
            : "Members see this tab as locked. The historical question bank and bank-specific mocks arrive in February; admins will unlock them for the cohort or one firm at a time."}
        </p>
      </Card>
    </>
  );
}

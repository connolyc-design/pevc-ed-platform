import { requireProfile } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui";

export default async function DashboardPage() {
  const profile = await requireProfile();
  const firstName = profile.full_name?.split(" ")[0];
  return (
    <>
      <PageTitle eyebrow="Dashboard" title={firstName ? `Welcome, ${firstName}` : "Welcome"} />
      <Card className="max-w-xl p-6">
        <p className="text-sm">
          You’re signed in as <strong>{profile.email}</strong> with the{" "}
          <strong className="capitalize">{profile.role}</strong> role.
        </p>
        <p className="mt-3 text-sm text-ink/70">
          This week’s session, homework and attendance will appear here as those features are
          built.
        </p>
      </Card>
    </>
  );
}

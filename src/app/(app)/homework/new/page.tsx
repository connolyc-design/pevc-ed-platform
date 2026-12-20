import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, PageTitle } from "@/components/ui";
import { AssignmentForm } from "../assignment-form";

export default async function NewAssignmentPage({ searchParams }: PageProps<"/homework/new">) {
  await requireRole("admin");
  const { module } = await searchParams;
  const supabase = await createClient();
  const { data: modules } = await supabase
    .from("modules")
    .select("id, title")
    .order("position")
    .returns<{ id: string; title: string }[]>();

  return (
    <div className="max-w-3xl">
      <Link href="/homework" className="text-sm text-navy-500 underline-offset-4 hover:underline">
        ← Homework
      </Link>
      <div className="mt-4">
        <PageTitle eyebrow="Homework" title="New assignment" />
      </div>
      <Card className="p-6">
        <AssignmentForm modules={modules ?? []} moduleId={typeof module === "string" ? module : undefined} />
      </Card>
    </div>
  );
}

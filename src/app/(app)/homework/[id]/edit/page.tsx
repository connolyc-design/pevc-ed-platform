import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ASSIGNMENT_COLUMNS, type Assignment } from "@/lib/program";
import { Card, PageTitle } from "@/components/ui";
import { AssignmentForm } from "../../assignment-form";

export default async function EditAssignmentPage({ params }: PageProps<"/homework/[id]/edit">) {
  const { id } = await params;
  await requireRole("admin");
  const supabase = await createClient();
  const [{ data: assignment }, { data: modules }] = await Promise.all([
    supabase.from("assignments").select(ASSIGNMENT_COLUMNS).eq("id", id).maybeSingle<Assignment>(),
    supabase.from("modules").select("id, title").order("position").returns<{ id: string; title: string }[]>(),
  ]);
  if (!assignment) notFound();

  return (
    <div className="max-w-3xl">
      <Link href={`/homework/${id}`} className="text-sm text-navy-500 underline-offset-4 hover:underline">
        ← {assignment.title}
      </Link>
      <div className="mt-4">
        <PageTitle eyebrow="Homework" title="Edit assignment" />
      </div>
      <Card className="p-6">
        <AssignmentForm modules={modules ?? []} assignment={assignment} />
      </Card>
    </div>
  );
}

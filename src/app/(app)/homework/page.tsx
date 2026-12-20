import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { latestByUser, memberStatus, one, rubricTotal, type RubricItem } from "@/lib/homework";
import { publishStatus } from "@/lib/program";
import { formatDateTime } from "@/lib/time";
import { Badge, Card, PageTitle, buttonClass } from "@/components/ui";

type Row = {
  id: string;
  title: string;
  due_at: string;
  publish_at: string | null;
  rubric: RubricItem[];
  modules: { slug: string; title: string; position: number } | null;
};

type Sub = {
  id: string;
  assignment_id: string;
  user_id: string;
  version: number;
  grades: { score: number } | { score: number }[] | null;
};

export default async function HomeworkPage() {
  const profile = await requireProfile();
  const isStaff = profile.role !== "member";
  const supabase = await createClient();

  // Members get only their own submissions back (row-level security); staff get everyone's.
  const [{ data: assignments }, { data: subs }] = await Promise.all([
    supabase
      .from("assignments")
      .select("id, title, due_at, publish_at, rubric, modules(slug, title, position)")
      .order("due_at")
      .returns<Row[]>(),
    supabase.from("submissions").select("id, assignment_id, user_id, version, grades(score)").returns<Sub[]>(),
  ]);
  const rows = assignments ?? [];
  const byAssignment = new Map<string, Sub[]>();
  for (const s of subs ?? []) {
    byAssignment.set(s.assignment_id, [...(byAssignment.get(s.assignment_id) ?? []), s]);
  }
  const now = new Date();

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageTitle eyebrow="Homework" title="Assignments" />
        {profile.role === "admin" && (
          <Link href="/homework/new" className={buttonClass("primary")}>
            New assignment
          </Link>
        )}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm tabular-nums">
          <thead className="text-xs uppercase tracking-wider text-navy-500">
            <tr>
              <th className="px-5 py-3 font-medium">Assignment</th>
              <th className="hidden px-5 py-3 font-medium sm:table-cell">Module</th>
              <th className="px-5 py-3 font-medium">Due</th>
              <th className="px-5 py-3 font-medium">{isStaff ? "Submissions" : "Status"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const latest = latestByUser(byAssignment.get(a.id) ?? []);
              let cell;
              if (isStaff) {
                const submitted = latest.size;
                const graded = [...latest.values()].filter((s) => one(s.grades)).length;
                const status = publishStatus(a.publish_at, now);
                cell = (
                  <div className="flex flex-wrap items-center gap-2">
                    <span>
                      {submitted} submitted · {graded} graded
                    </span>
                    {submitted > graded && <Badge tone="gold">{submitted - graded} to grade</Badge>}
                    {status.kind !== "published" && <Badge>{status.label}</Badge>}
                  </div>
                );
              } else {
                const mine = latest.get(profile.user_id);
                const status = memberStatus(
                  a.due_at,
                  mine ? { version: mine.version, score: one(mine.grades)?.score } : null,
                  rubricTotal(a.rubric),
                  now,
                );
                cell = <Badge tone={status.tone}>{status.label}</Badge>;
              }
              return (
                <tr key={a.id} className="border-t border-rule">
                  <td className="px-5 py-3">
                    <Link
                      href={`/homework/${a.id}`}
                      className="font-medium text-navy-500 underline-offset-4 hover:underline"
                    >
                      {a.title}
                    </Link>
                  </td>
                  <td className="hidden px-5 py-3 sm:table-cell">{a.modules?.title ?? "—"}</td>
                  <td className="whitespace-nowrap px-5 py-3">{formatDateTime(a.due_at)}</td>
                  <td className="px-5 py-3">{cell}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-6 text-ink/60">
                  No homework has been posted yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

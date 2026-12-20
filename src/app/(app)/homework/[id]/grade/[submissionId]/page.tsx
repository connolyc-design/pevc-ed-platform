import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { answerKeyHref, fileHref } from "@/lib/files";
import { one, rubricTotal } from "@/lib/homework";
import { ASSIGNMENT_COLUMNS, type Assignment } from "@/lib/program";
import { formatDateTime } from "@/lib/time";
import { Card, Field, PageTitle, inputClass } from "@/components/ui";
import { UploadForm } from "@/components/upload-form";
import { saveGrade } from "../../../actions";

type Grade = { score: number; rubric_scores: number[]; comments: string | null };

export default async function GradePage({ params }: PageProps<"/homework/[id]/grade/[submissionId]">) {
  const { id, submissionId } = await params;
  await requireRole("admin", "grader");
  const supabase = await createClient();

  const [{ data: assignment }, { data: submission }] = await Promise.all([
    supabase.from("assignments").select(ASSIGNMENT_COLUMNS).eq("id", id).maybeSingle<Assignment>(),
    supabase
      .from("submissions")
      .select("id, user_id, storage_path, file_name, submitted_at, version, grades(score, rubric_scores, comments)")
      .eq("id", submissionId)
      .eq("assignment_id", id)
      .maybeSingle<{
        id: string;
        user_id: string;
        storage_path: string;
        file_name: string;
        submitted_at: string;
        version: number;
        grades: Grade | Grade[] | null;
      }>(),
  ]);
  if (!assignment || !submission) notFound();

  const [{ data: person }, { count: newer }] = await Promise.all([
    supabase.from("profiles").select("full_name, email").eq("user_id", submission.user_id).maybeSingle(),
    supabase
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .eq("assignment_id", id)
      .eq("user_id", submission.user_id)
      .gt("version", submission.version),
  ]);
  const grade = one(submission.grades);
  const rubric = assignment.rubric.length
    ? assignment.rubric
    : [{ criterion: "Overall score", points: undefined as number | undefined }];

  return (
    <div className="max-w-3xl">
      <Link href={`/homework/${id}`} className="text-sm text-navy-500 underline-offset-4 hover:underline">
        ← {assignment.title}
      </Link>
      <div className="mt-4">
        <PageTitle eyebrow={`Grading · ${assignment.title}`} title={person?.full_name ?? person?.email ?? "Member"} />
      </div>

      <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
        <div>
          <a
            href={fileHref("submissions", submission.storage_path)}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-navy-500 underline-offset-4 hover:underline"
          >
            Open {submission.file_name}
          </a>
          <p className="text-ink/60 tabular-nums">
            Version {submission.version} · submitted {formatDateTime(submission.submitted_at)}
          </p>
        </div>
        {assignment.key_file_name && (
          <a
            href={answerKeyHref(id)}
            target="_blank"
            rel="noreferrer"
            className="text-navy-500 underline-offset-4 hover:underline"
          >
            Answer key
          </a>
        )}
      </Card>
      {(newer ?? 0) > 0 && (
        <p role="alert" className="mb-6 text-sm text-warning">
          This member resubmitted after this version. Grade their latest version instead.
        </p>
      )}

      <Card className="p-5">
        <UploadForm action={saveGrade} uploads={{}} submitLabel={grade ? "Update grade" : "Save grade"}>
          <input type="hidden" name="submission_id" value={submission.id} />
          <div className="divide-y divide-rule">
            {rubric.map((r, i) => (
              <label key={i} className="flex items-center justify-between gap-4 py-3 text-sm">
                <span>{r.criterion}</span>
                <span className="flex items-center gap-2 tabular-nums">
                  <input
                    type="number"
                    name="score"
                    required
                    min={0}
                    max={r.points}
                    step="0.5"
                    defaultValue={grade?.rubric_scores[i] ?? (assignment.rubric.length ? undefined : grade?.score)}
                    aria-label={`Score for ${r.criterion}`}
                    className="w-20 rounded-btn border border-rule bg-white px-2 py-1 text-right"
                  />
                  {r.points !== undefined && <span className="w-12 text-ink/60">/ {r.points}</span>}
                </span>
              </label>
            ))}
          </div>
          {assignment.rubric.length > 0 && (
            <p className="text-right text-sm text-ink/60 tabular-nums">Out of {rubricTotal(assignment.rubric)}</p>
          )}
          <Field label="Comments for the member">
            <textarea name="comments" rows={5} defaultValue={grade?.comments ?? ""} className={inputClass} />
          </Field>
        </UploadForm>
      </Card>
    </div>
  );
}

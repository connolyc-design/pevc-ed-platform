import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile, type Profile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { answerKeyHref, fileHref } from "@/lib/files";
import {
  latestByUser,
  memberStatus,
  one,
  rubricTotal,
  submitState,
  SUBMISSION_ACCEPT,
} from "@/lib/homework";
import { ASSIGNMENT_COLUMNS, publishStatus, type Assignment } from "@/lib/program";
import { formatDateTime } from "@/lib/time";
import { Badge, Card, Eyebrow, Field, SectionTitle, buttonClass, inputClass } from "@/components/ui";
import { UploadForm } from "@/components/upload-form";
import { submitHomework } from "../actions";

type Grade = { score: number; rubric_scores: number[]; comments: string | null };
type Submission = {
  id: string;
  user_id: string;
  storage_path: string;
  file_name: string;
  submitted_at: string;
  version: number;
  grades: Grade | Grade[] | null;
};

export default async function AssignmentPage({ params }: PageProps<"/homework/[id]">) {
  const { id } = await params;
  const profile = await requireProfile();
  const isStaff = profile.role !== "member";
  const supabase = await createClient();

  const { data: assignment } = await supabase
    .from("assignments")
    .select(`${ASSIGNMENT_COLUMNS}, modules(slug, title)`)
    .eq("id", id)
    .maybeSingle<Assignment & { modules: { slug: string; title: string } | null }>();
  if (!assignment) notFound();

  const { data: subs } = await supabase
    .from("submissions")
    .select("id, user_id, storage_path, file_name, submitted_at, version, grades(score, rubric_scores, comments)")
    .eq("assignment_id", id)
    .order("version")
    .returns<Submission[]>();
  const submissions = subs ?? [];
  const now = new Date();
  const keyUnlocked = isStaff || new Date(assignment.due_at).getTime() <= now.getTime();
  const total = rubricTotal(assignment.rubric);
  const status = publishStatus(assignment.publish_at, now);

  return (
    <div className="max-w-4xl">
      <Link href="/homework" className="text-sm text-navy-500 underline-offset-4 hover:underline">
        ← Homework
      </Link>

      <div className="mb-8 mt-4">
        <Eyebrow>
          {assignment.modules ? (
            <Link href={`/modules/${assignment.modules.slug}`} className="hover:underline">
              {assignment.modules.title}
            </Link>
          ) : (
            "Homework"
          )}
        </Eyebrow>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-3xl font-semibold text-navy-700">{assignment.title}</h1>
          {isStaff && status.kind !== "published" && <Badge>{status.label}</Badge>}
        </div>
        <p className="mt-2 text-sm text-ink/70 tabular-nums">Due {formatDateTime(assignment.due_at)}</p>
        <div className="mt-4 h-px w-12 bg-navy-700" />
        {profile.role === "admin" && (
          <Link href={`/homework/${id}/edit`} className={`${buttonClass("secondary")} mt-4`}>
            Edit assignment
          </Link>
        )}
      </div>

      <div className="space-y-8">
        <section>
          <SectionTitle>Instructions</SectionTitle>
          <Card className="space-y-4 p-5 text-sm">
            {assignment.instructions ? (
              <p className="whitespace-pre-wrap">{assignment.instructions}</p>
            ) : (
              <p className="text-ink/60">No written instructions. See the attached file.</p>
            )}
            <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-rule pt-4">
              {assignment.student_file ? (
                <a
                  href={fileHref("materials", assignment.student_file)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-navy-500 underline-offset-4 hover:underline"
                >
                  Download: {assignment.student_file_name ?? "assignment file"}
                </a>
              ) : null}
              {assignment.key_file_name &&
                (keyUnlocked ? (
                  <a
                    href={answerKeyHref(id)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-navy-500 underline-offset-4 hover:underline"
                  >
                    Answer key: {assignment.key_file_name}
                  </a>
                ) : (
                  <span className="text-ink/60">The answer key unlocks after the due date.</span>
                ))}
            </div>
          </Card>
        </section>

        {assignment.rubric.length > 0 && (
          <section>
            <SectionTitle>Rubric</SectionTitle>
            <Card>
              <table className="w-full text-sm tabular-nums">
                <tbody>
                  {assignment.rubric.map((r, i) => (
                    <tr key={i} className="border-b border-rule last:border-0">
                      <td className="px-5 py-2">{r.criterion}</td>
                      <td className="px-5 py-2 text-right">{r.points}</td>
                    </tr>
                  ))}
                  <tr className="font-medium">
                    <td className="px-5 py-2">Total</td>
                    <td className="px-5 py-2 text-right">{total}</td>
                  </tr>
                </tbody>
              </table>
            </Card>
          </section>
        )}

        {isStaff ? (
          <StaffSubmissions assignmentId={id} dueAt={assignment.due_at} submissions={submissions} total={total} />
        ) : (
          <MySubmission
            profile={profile}
            assignment={assignment}
            submissions={submissions.filter((s) => s.user_id === profile.user_id)}
            total={total}
            now={now}
          />
        )}
      </div>
    </div>
  );
}

function MySubmission({
  profile,
  assignment,
  submissions,
  total,
  now,
}: {
  profile: Profile;
  assignment: Assignment;
  submissions: Submission[];
  total: number;
  now: Date;
}) {
  const latest = submissions.at(-1) ?? null;
  const grade = latest ? one(latest.grades) : null;
  const state = submitState(assignment.due_at, submissions.length, now);
  const status = memberStatus(
    assignment.due_at,
    latest ? { version: latest.version, score: grade?.score } : null,
    total,
    now,
  );

  return (
    <section>
      <div className="mb-3 flex items-center gap-3">
        <h2 className="font-serif text-xl font-semibold text-navy-700">Your submission</h2>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      <Card className="divide-y divide-rule">
        {submissions.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
            <a
              href={fileHref("submissions", s.storage_path)}
              target="_blank"
              rel="noreferrer"
              className="text-navy-500 underline-offset-4 hover:underline"
            >
              {s.file_name}
            </a>
            <span className="text-ink/60 tabular-nums">
              Version {s.version} · {formatDateTime(s.submitted_at)}
            </span>
          </div>
        ))}

        {grade && (
          <div className="px-5 py-4 text-sm">
            <p className="font-medium">
              Score: <span className="tabular-nums">{total ? `${grade.score} / ${total}` : grade.score}</span>
            </p>
            {assignment.rubric.length > 0 && (
              <ul className="mt-2 space-y-1 tabular-nums">
                {assignment.rubric.map((r, i) => (
                  <li key={i} className="flex justify-between gap-4 text-ink/80">
                    <span>{r.criterion}</span>
                    <span>
                      {grade.rubric_scores[i] ?? "—"} / {r.points}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {grade.comments && (
              <p className="mt-3 whitespace-pre-wrap border-l-2 border-navy-500 pl-3">{grade.comments}</p>
            )}
          </div>
        )}

        <div className="px-5 py-4">
          {state.canSubmit ? (
            <UploadForm
              action={submitHomework}
              uploads={{ file: { bucket: "submissions", folder: `${assignment.id}/${profile.user_id}` } }}
              submitLabel={state.nextVersion > 1 ? "Resubmit" : "Submit"}
            >
              <input type="hidden" name="assignment_id" value={assignment.id} />
              <Field
                label={state.nextVersion > 1 ? "Resubmit (your one resubmission)" : "Upload your work"}
                hint="Scan or photograph your handwritten work into one PDF. You can resubmit once before the due date; the latest version is graded."
              >
                <input
                  name="file"
                  type="file"
                  required
                  accept={SUBMISSION_ACCEPT}
                  className={`${inputClass} file:mr-3 file:border-0 file:bg-transparent file:text-navy-500`}
                />
              </Field>
            </UploadForm>
          ) : (
            <p className="text-sm text-ink/60">{state.reason}</p>
          )}
        </div>
      </Card>
    </section>
  );
}

async function StaffSubmissions({
  assignmentId,
  dueAt,
  submissions,
  total,
}: {
  assignmentId: string;
  dueAt: string;
  submissions: Submission[];
  total: number;
}) {
  const supabase = await createClient();
  const { data: members } = await supabase
    .from("profiles")
    .select("user_id, full_name, email")
    .eq("role", "member")
    .order("full_name")
    .returns<{ user_id: string; full_name: string | null; email: string }[]>();
  const latest = latestByUser(submissions);
  const people = new Map((members ?? []).map((m) => [m.user_id, m]));
  // Anyone who submitted, then every other member, so missing work shows too.
  const ids = [...latest.keys(), ...(members ?? []).map((m) => m.user_id).filter((u) => !latest.has(u))];
  const overdue = new Date(dueAt).getTime() <= new Date().getTime();

  return (
    <section>
      <SectionTitle>Submissions</SectionTitle>
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm tabular-nums">
          <thead className="text-xs uppercase tracking-wider text-navy-500">
            <tr>
              <th className="px-5 py-3 font-medium">Member</th>
              <th className="px-5 py-3 font-medium">Latest file</th>
              <th className="px-5 py-3 font-medium">Score</th>
              <th className="px-5 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {ids.map((uid) => {
              const s = latest.get(uid);
              const person = people.get(uid);
              const grade = s ? one(s.grades) : null;
              return (
                <tr key={uid} className="border-t border-rule">
                  <td className="px-5 py-3">{person?.full_name ?? person?.email ?? "Former member"}</td>
                  <td className="px-5 py-3">
                    {s ? (
                      <>
                        <a
                          href={fileHref("submissions", s.storage_path)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-navy-500 underline-offset-4 hover:underline"
                        >
                          {s.file_name}
                        </a>
                        <span className="block text-xs text-ink/60">
                          v{s.version} · {formatDateTime(s.submitted_at)}
                        </span>
                      </>
                    ) : (
                      <Badge tone={overdue ? "danger" : "neutral"}>{overdue ? "Missing" : "Not submitted"}</Badge>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    {grade ? (total ? `${grade.score} / ${total}` : grade.score) : s ? <Badge tone="gold">To grade</Badge> : "—"}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {s && (
                      <Link
                        href={`/homework/${assignmentId}/grade/${s.id}`}
                        className="text-navy-500 underline-offset-4 hover:underline"
                      >
                        {grade ? "Edit grade" : "Grade"}
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
            {ids.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-6 text-ink/60">
                  No members have signed in yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </section>
  );
}

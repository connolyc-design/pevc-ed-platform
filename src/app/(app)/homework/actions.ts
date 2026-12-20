"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import {
  isAllowedSubmission,
  parseRubric,
  scoreFromRubric,
  type RubricItem,
} from "@/lib/homework";
import { fromClubInput } from "@/lib/time";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/components/upload-form";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** Creates or updates an assignment (admins only). */
export async function saveAssignment(_prev: FormState, form: FormData): Promise<FormState> {
  await requireRole("admin");
  const id = text(form, "id") || null;
  const title = text(form, "title");
  const moduleId = text(form, "module_id");
  const dueAt = fromClubInput(text(form, "due_at"));
  const publishRaw = text(form, "publish_at");
  const publishAt = publishRaw ? fromClubInput(publishRaw) : null;
  const { rubric, errors } = parseRubric(text(form, "rubric"));

  if (!title) return { error: "Give the assignment a title." };
  if (!moduleId) return { error: "Pick a module." };
  if (!dueAt) return { error: "Set a due date." };
  if (publishRaw && !publishAt) return { error: "The publish date isn’t a valid date." };
  if (errors.length) return { error: errors.join(" ") };

  const row: Record<string, unknown> = {
    title,
    module_id: moduleId,
    instructions: text(form, "instructions"),
    due_at: dueAt,
    publish_at: publishAt,
    rubric,
  };
  const replaced: string[] = [];
  const supabase = await createClient();

  for (const field of ["student_file", "key_file"] as const) {
    const path = text(form, `${field}_path`);
    if (!path) continue;
    row[field] = path;
    row[`${field}_name`] = text(form, `${field}_name`);
    if (id) {
      // Remember the old file so it can be removed once the new one is saved.
      if (field === "key_file") {
        const { data } = await supabase.rpc("answer_key_path", { p_assignment_id: id });
        if (data) replaced.push(data as string);
      } else {
        const { data } = await supabase.from("assignments").select("student_file").eq("id", id).maybeSingle();
        if (data?.student_file) replaced.push(data.student_file);
      }
    }
  }

  let savedId = id;
  if (id) {
    const { error } = await supabase.from("assignments").update(row).eq("id", id);
    if (error) return { error: error.message };
  } else {
    const { data, error } = await supabase.from("assignments").insert(row).select("id").single();
    if (error) return { error: error.message };
    savedId = data.id;
  }
  if (replaced.length) await supabase.storage.from("materials").remove(replaced);

  revalidatePath("/homework", "layout");
  revalidatePath("/modules", "layout");
  redirect(`/homework/${savedId}`);
}

/** A member hands in homework. The database sets the version and enforces the deadline. */
export async function submitHomework(_prev: FormState, form: FormData): Promise<FormState> {
  await requireRole("member");
  const assignmentId = text(form, "assignment_id");
  const path = text(form, "file_path");
  const fileName = text(form, "file_name");
  if (!path) return { error: "Choose a file to submit." };
  if (!isAllowedSubmission(fileName)) return { error: "Upload a PDF, Excel or Word file." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("submissions")
    .insert({ assignment_id: assignmentId, storage_path: path, file_name: fileName })
    .select("version")
    .single();
  if (error) return { error: error.message };

  revalidatePath(`/homework/${assignmentId}`);
  revalidatePath("/homework");
  return {
    message:
      data.version > 1
        ? "Resubmitted. This version is the one that will be graded."
        : "Submitted. You can resubmit once before the due date.",
  };
}

/** A grader or admin scores a submission against the rubric. */
export async function saveGrade(_prev: FormState, form: FormData): Promise<FormState> {
  await requireRole("admin", "grader");
  const submissionId = text(form, "submission_id");
  const supabase = await createClient();

  const { data: submission } = await supabase
    .from("submissions")
    .select("id, assignment_id, assignments(rubric)")
    .eq("id", submissionId)
    .maybeSingle<{ id: string; assignment_id: string; assignments: { rubric: RubricItem[] } | null }>();
  if (!submission) return { error: "That submission no longer exists." };

  const result = scoreFromRubric(submission.assignments?.rubric ?? [], form.getAll("score").map(String));
  if ("error" in result) return { error: result.error };

  const { error } = await supabase.from("grades").upsert(
    {
      submission_id: submissionId,
      score: result.score,
      rubric_scores: result.rubricScores,
      comments: text(form, "comments") || null,
    },
    { onConflict: "submission_id" },
  );
  if (error) return { error: error.message };

  revalidatePath(`/homework/${submission.assignment_id}`, "layout");
  revalidatePath("/homework");
  redirect(`/homework/${submission.assignment_id}`);
}

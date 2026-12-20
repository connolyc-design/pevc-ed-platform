import { rubricToText } from "@/lib/homework";
import type { Assignment } from "@/lib/program";
import { toClubInput } from "@/lib/time";
import { Field, inputClass } from "@/components/ui";
import { UploadForm } from "@/components/upload-form";
import { saveAssignment } from "./actions";

const fileInput = `${inputClass} file:mr-3 file:border-0 file:bg-transparent file:text-navy-500`;

/** Admin form to create or edit an assignment. */
export function AssignmentForm({
  modules,
  assignment,
  moduleId,
}: {
  modules: { id: string; title: string }[];
  assignment?: Assignment;
  moduleId?: string;
}) {
  return (
    <UploadForm
      action={saveAssignment}
      uploads={{
        student_file: { bucket: "materials", folder: "assignments" },
        key_file: { bucket: "materials", folder: "keys" },
      }}
      submitLabel={assignment ? "Save changes" : "Create assignment"}
      className="space-y-5"
    >
      {assignment && <input type="hidden" name="id" value={assignment.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2">
          <input name="title" required defaultValue={assignment?.title} className={inputClass} />
        </Field>
        <Field label="Module">
          <select
            name="module_id"
            required
            defaultValue={assignment?.module_id ?? moduleId ?? ""}
            className={inputClass}
          >
            <option value="" disabled>
              Pick a module
            </option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </Field>
        <div />
        <Field label="Due" hint="Ann Arbor time. Submissions close and the answer key unlocks at this moment.">
          <input
            type="datetime-local"
            name="due_at"
            required
            defaultValue={toClubInput(assignment?.due_at)}
            className={inputClass}
          />
        </Field>
        <Field
          label="Publish"
          hint="Members see it from this time on, once its module is published too. Leave blank to keep it a draft."
        >
          <input
            type="datetime-local"
            name="publish_at"
            defaultValue={toClubInput(assignment?.publish_at)}
            className={inputClass}
          />
        </Field>
        <Field label="Instructions" className="sm:col-span-2">
          <textarea
            name="instructions"
            rows={6}
            defaultValue={assignment?.instructions}
            className={inputClass}
          />
        </Field>
        <Field
          label="Rubric"
          hint="One criterion per line, ending in its points, e.g. “Purchase price and premium, 5”. Leave blank to grade with one overall score."
          className="sm:col-span-2"
        >
          <textarea
            name="rubric"
            rows={5}
            defaultValue={assignment ? rubricToText(assignment.rubric) : ""}
            placeholder={"Accretion / dilution math, 5\nSources and uses, 3\nWritten explanation, 2"}
            className={`${inputClass} font-mono`}
          />
        </Field>
        <Field
          label="Student version (what members download)"
          hint={assignment?.student_file_name ? `Current file: ${assignment.student_file_name}. Choose a file to replace it.` : undefined}
        >
          <input name="student_file" type="file" className={fileInput} />
        </Field>
        <Field
          label="Answer key"
          hint={
            assignment?.key_file_name
              ? `Current file: ${assignment.key_file_name}. Choose a file to replace it.`
              : "Admins and graders can open it at once; members after the due date."
          }
        >
          <input name="key_file" type="file" className={fileInput} />
        </Field>
      </div>
    </UploadForm>
  );
}

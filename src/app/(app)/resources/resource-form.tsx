import { RESOURCE_TYPE_LABELS, RESOURCE_TYPES } from "@/lib/resources";
import { Field, inputClass } from "@/components/ui";
import { UploadForm } from "@/components/upload-form";
import { addResource } from "./actions";

/** Admin form to add a file or link to the library, optionally inside a module. */
export function ResourceForm({
  modules,
  moduleId,
}: {
  modules: { id: string; title: string }[];
  moduleId?: string;
}) {
  return (
    <UploadForm
      action={addResource}
      uploads={{ file: { bucket: "materials", folder: "resources" } }}
      submitLabel="Add resource"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title">
          <input name="title" required className={inputClass} />
        </Field>
        <Field label="Type">
          <select name="type" defaultValue="deck" className={inputClass}>
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {RESOURCE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </Field>
        {moduleId ? (
          <input type="hidden" name="module_id" value={moduleId} />
        ) : (
          <Field label="Module">
            <select name="module_id" defaultValue="" className={inputClass}>
              <option value="">No module (general)</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field
          label="Who can see it"
          hint="Answer and interviewer keys are always staff-only. Use staff-only for licensed guides."
        >
          <select name="visibility" defaultValue="members" className={inputClass}>
            <option value="members">Everyone (once the module is published)</option>
            <option value="staff">Admins and graders only</option>
          </select>
        </Field>
        <Field label="Description (optional)" className="sm:col-span-2">
          <input name="description" className={inputClass} />
        </Field>
        <Field label="File">
          <input name="file" type="file" className={`${inputClass} file:mr-3 file:border-0 file:bg-transparent file:text-navy-500`} />
        </Field>
        <Field label="Or a link">
          <input name="url" type="url" placeholder="https://" className={inputClass} />
        </Field>
      </div>
    </UploadForm>
  );
}

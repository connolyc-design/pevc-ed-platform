"use client";

import { useActionState, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { contentTypeFor, safeFileName } from "@/lib/homework";
import { Button } from "@/components/ui";

export type FormState = { error?: string; message?: string };

type UploadSpec = { bucket: "materials" | "submissions"; folder: string };

/**
 * A form whose file inputs upload straight from the browser to Supabase
 * Storage (Vercel caps request bodies at 4.5 MB, too small for decks and
 * spreadsheets). For each file input named in `uploads`, the chosen file is
 * uploaded to <folder>/<random id>-<name> and the server action receives
 * `<field>_path` and `<field>_name` in place of the file. Storage row-level
 * security decides who may upload where.
 */
export function UploadForm({
  action,
  uploads,
  submitLabel,
  children,
  className = "space-y-4",
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  uploads: Record<string, UploadSpec>;
  submitLabel: string;
  children: ReactNode;
  className?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [state, formAction, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const supabase = createClient();
    try {
      setUploading(true);
      for (const [field, spec] of Object.entries(uploads)) {
        const file = form.get(field);
        form.delete(field);
        if (!(file instanceof File) || file.size === 0) continue;
        const path = `${spec.folder}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
        const { error } = await supabase.storage.from(spec.bucket).upload(path, file, {
          contentType: contentTypeFor(file.name),
          upsert: false,
        });
        if (error) return { error: `Couldn’t upload ${file.name}: ${error.message}` };
        form.set(`${field}_path`, path);
        form.set(`${field}_name`, file.name);
      }
    } finally {
      setUploading(false);
    }
    return action(prev, form);
  }, {});

  return (
    <form action={formAction} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {uploading ? "Uploading…" : pending ? "Saving…" : submitLabel}
        </Button>
        {state.message && <p className="text-sm text-success">{state.message}</p>}
        {state.error && (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}

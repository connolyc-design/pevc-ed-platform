"use client";

import { useActionState, useRef } from "react";
import { Button } from "@/components/ui";
import { addToRoster, type AddState } from "./actions";

export function AddForm({ cohorts }: { cohorts: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<AddState, FormData>(addToRoster, {});
  const textarea = useRef<HTMLTextAreaElement>(null);

  async function loadCsv(file: File | undefined) {
    if (!file || !textarea.current) return;
    textarea.current.value = await file.text();
  }

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="emails" className="text-sm font-medium">
          Emails
        </label>
        <textarea
          ref={textarea}
          id="emails"
          name="emails"
          rows={5}
          placeholder={"one@umich.edu\ntwo@umich.edu"}
          className="mt-1 block w-full rounded-card border border-rule p-3 text-sm"
        />
        <label className="mt-2 inline-block cursor-pointer text-sm text-navy-500 underline-offset-4 hover:underline">
          Or load a CSV file
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            className="sr-only"
            onChange={(e) => loadCsv(e.target.files?.[0])}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <label className="text-sm font-medium">
          Role
          <select name="role" defaultValue="member" className="mt-1 block rounded-btn border border-rule bg-white px-3 py-2">
            <option value="member">Member</option>
            <option value="grader">Grader</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <label className="text-sm font-medium">
          Cohort
          <select name="cohort_id" defaultValue={cohorts[0]?.id ?? ""} className="mt-1 block rounded-btn border border-rule bg-white px-3 py-2">
            <option value="">None</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add to roster"}
        </Button>
      </div>
      {state.message && <p className="text-sm text-success">{state.message}</p>}
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}

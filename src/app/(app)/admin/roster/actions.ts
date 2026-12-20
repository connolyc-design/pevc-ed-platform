"use server";

import { revalidatePath } from "next/cache";
import { requireRole, type Role } from "@/lib/auth";
import { parseEmails } from "@/lib/roster";
import { createClient } from "@/lib/supabase/server";

const ROLES: Role[] = ["admin", "grader", "member"];

export type AddState = { message?: string; error?: string };

export async function addToRoster(_prev: AddState, form: FormData): Promise<AddState> {
  await requireRole("admin");
  const role = String(form.get("role")) as Role;
  if (!ROLES.includes(role)) return { error: "Pick a role." };
  const cohortId = String(form.get("cohort_id") || "") || null;

  const { valid, rejected } = parseEmails(String(form.get("emails") ?? ""));
  if (valid.length === 0) {
    return {
      error: rejected.length
        ? `No umich.edu addresses found. Not added: ${rejected.join(", ")}`
        : "Paste at least one umich.edu email.",
    };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase.from("roster").select("email").in("email", valid);
  const already = new Set((existing ?? []).map((r) => r.email as string));
  const fresh = valid.filter((e) => !already.has(e));

  if (fresh.length) {
    const { error } = await supabase
      .from("roster")
      .insert(fresh.map((email) => ({ email, role, cohort_id: cohortId })));
    if (error) return { error: error.message };
  }
  revalidatePath("/admin/roster");

  const parts = [`Added ${fresh.length} ${fresh.length === 1 ? "person" : "people"}.`];
  if (already.size) parts.push(`Already on the roster: ${[...already].join(", ")}.`);
  if (rejected.length) parts.push(`Not umich.edu, skipped: ${rejected.join(", ")}.`);
  return { message: parts.join(" ") };
}

export async function updateRosterEntry(form: FormData) {
  await requireRole("admin");
  const id = String(form.get("id"));
  const supabase = await createClient();

  const changes: { role?: Role; active?: boolean } = {};
  const role = form.get("role");
  if (role && ROLES.includes(role as Role)) changes.role = role as Role;
  const active = form.get("active");
  if (active === "true" || active === "false") changes.active = active === "true";

  const { error } = await supabase.from("roster").update(changes).eq("id", id);
  if (error) {
    // The database refuses to remove or demote the last active admin.
    throw new Error(error.message);
  }
  revalidatePath("/admin/roster");
}

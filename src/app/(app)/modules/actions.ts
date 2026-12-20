"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { fromClubInput } from "@/lib/time";
import { createClient } from "@/lib/supabase/server";

/** Sets or clears (draft) a module's publish date. */
export async function setModulePublishDate(form: FormData) {
  await requireRole("admin");
  const id = String(form.get("id"));
  const publishAt = form.get("clear") ? null : fromClubInput(String(form.get("publish_at") ?? ""));
  const supabase = await createClient();
  const { error } = await supabase.from("modules").update({ publish_at: publishAt }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/modules", "layout");
}

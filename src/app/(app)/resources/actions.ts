"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { isResourceType, STAFF_ONLY_TYPES } from "@/lib/resources";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/components/upload-form";

export async function addResource(_prev: FormState, form: FormData): Promise<FormState> {
  await requireRole("admin");
  const title = String(form.get("title") ?? "").trim();
  const type = form.get("type");
  const moduleId = String(form.get("module_id") ?? "") || null;
  const url = String(form.get("url") ?? "").trim() || null;
  const storagePath = String(form.get("file_path") ?? "") || null;
  const fileName = String(form.get("file_name") ?? "") || null;
  let visibility = form.get("visibility") === "staff" ? "staff" : "members";

  if (!title) return { error: "Give the resource a title." };
  if (!isResourceType(type)) return { error: "Pick a type." };
  if (STAFF_ONLY_TYPES.includes(type)) visibility = "staff";
  if (!url && !storagePath) return { error: "Choose a file or paste a link." };
  if (url && storagePath) return { error: "Use either a file or a link, not both." };
  if (url && !url.startsWith("https://")) return { error: "Links must start with https://." };

  const supabase = await createClient();
  const { error } = await supabase.from("resources").insert({
    title,
    description: String(form.get("description") ?? "").trim() || null,
    type,
    module_id: moduleId,
    url,
    storage_path: storagePath,
    file_name: fileName,
    visibility,
  });
  if (error) return { error: error.message };

  revalidatePath("/resources");
  revalidatePath("/modules", "layout");
  return { message: `Added “${title}”.` };
}

export async function deleteResource(form: FormData) {
  await requireRole("admin");
  const id = String(form.get("id"));
  const supabase = await createClient();
  const { data: resource } = await supabase
    .from("resources")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();
  const { error } = await supabase.from("resources").delete().eq("id", id);
  if (error) throw new Error(error.message);
  if (resource?.storage_path) {
    await supabase.storage.from("materials").remove([resource.storage_path]);
  }
  revalidatePath("/resources");
  revalidatePath("/modules", "layout");
}

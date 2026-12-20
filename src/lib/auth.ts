import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "grader" | "member";

export type Profile = {
  user_id: string;
  email: string;
  full_name: string | null;
  role: Role;
  avatar_url: string | null;
};

/**
 * The signed-in user's profile. Sends anyone not signed in to /login and
 * anyone no longer on the roster to /not-on-roster. The database enforces
 * the same rules with row-level security; this only picks the right page.
 */
export async function requireProfile(): Promise<Profile> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id, email, full_name, role, avatar_url")
    .eq("user_id", claims.claims.sub)
    .maybeSingle();
  if (!profile) redirect("/not-on-roster");
  return profile as Profile;
}

export async function requireRole(...roles: Role[]): Promise<Profile> {
  const profile = await requireProfile();
  if (!roles.includes(profile.role)) redirect("/");
  return profile;
}

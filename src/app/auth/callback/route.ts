import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Google sends the user back here after sign-in.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/login?error=oauth`);

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}/login?error=oauth`);

  // Creates the profile from the roster, or returns null if the email is not
  // on it. Not on the roster: sign straight back out.
  const { data: role } = await supabase.rpc("claim_profile");
  if (!role) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/not-on-roster`);
  }
  return NextResponse.redirect(`${origin}/`);
}

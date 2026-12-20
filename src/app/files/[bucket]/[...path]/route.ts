import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Serves private files: checks access as the signed-in user (storage
// row-level security decides) and redirects to a signed URL that lasts a
// minute. /files/key/<assignment id> serves a homework answer key, whose
// path only answer_key_path() reveals, and only once it has unlocked.
export async function GET(_req: NextRequest, ctx: RouteContext<"/files/[bucket]/[...path]">) {
  const { bucket, path } = await ctx.params;
  const supabase = await createClient();

  let storageBucket: string;
  let objectPath: string;
  if (bucket === "key" && path.length === 1) {
    const { data } = await supabase.rpc("answer_key_path", { p_assignment_id: path[0] });
    if (!data) return notFound();
    storageBucket = "materials";
    objectPath = data as string;
  } else if (bucket === "materials" || bucket === "submissions") {
    storageBucket = bucket;
    objectPath = path.join("/");
  } else {
    return notFound();
  }

  const { data, error } = await supabase.storage
    .from(storageBucket)
    .createSignedUrl(objectPath, 60);
  if (error || !data) return notFound();
  return NextResponse.redirect(data.signedUrl);
}

function notFound() {
  return new NextResponse("File not found, or you don’t have access to it.", { status: 404 });
}

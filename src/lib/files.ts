// Links to private files. They go through /files, which checks the signed-in
// user's access (storage row-level security) and redirects to a short-lived
// signed URL, so a copied link is useless to anyone else.

export type Bucket = "materials" | "submissions";

export function fileHref(bucket: Bucket, path: string): string {
  return `/files/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export function answerKeyHref(assignmentId: string): string {
  return `/files/key/${assignmentId}`;
}

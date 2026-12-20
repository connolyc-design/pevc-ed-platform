// Rules for assignments, rubrics and submissions that the pages share. The
// database enforces the same submission rules (see the program migration);
// these exist so the UI can explain them before anyone hits a refusal.

export type RubricItem = { criterion: string; points: number };

export const MAX_VERSIONS = 2;

/**
 * Reads a rubric typed one criterion per line, ending in its points:
 *   "Accretion / dilution math, 5"  or  "Sources and uses — 3"
 */
export function parseRubric(text: string): { rubric: RubricItem[]; errors: string[] } {
  const rubric: RubricItem[] = [];
  const errors: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(.*?)[\s,:|—–-]+(\d+(?:\.\d+)?)\s*(?:pts?|points?)?$/i.exec(line);
    if (!m || !m[1].trim()) {
      errors.push(`“${line}” needs points at the end, like “${line}, 5”.`);
      continue;
    }
    rubric.push({ criterion: m[1].trim(), points: Number(m[2]) });
  }
  return { rubric, errors };
}

export function rubricToText(rubric: RubricItem[]): string {
  return rubric.map((r) => `${r.criterion}, ${r.points}`).join("\n");
}

export function rubricTotal(rubric: RubricItem[]): number {
  return rubric.reduce((sum, r) => sum + r.points, 0);
}

/**
 * Checks one score per criterion (each between 0 and its points) and returns
 * the total. An assignment without a rubric takes a single overall score.
 */
export function scoreFromRubric(
  rubric: RubricItem[],
  scores: (string | number | null | undefined)[],
): { score: number; rubricScores: number[] } | { error: string } {
  const items = rubric.length ? rubric : [{ criterion: "Score", points: Infinity }];
  const rubricScores: number[] = [];
  for (let i = 0; i < items.length; i++) {
    const raw = scores[i];
    const n = typeof raw === "number" ? raw : Number(String(raw ?? "").trim());
    if (raw === null || raw === undefined || String(raw).trim() === "" || !Number.isFinite(n)) {
      return { error: `Enter a score for “${items[i].criterion}”.` };
    }
    if (n < 0 || n > items[i].points) {
      return { error: `“${items[i].criterion}” must be between 0 and ${items[i].points}.` };
    }
    rubricScores.push(n);
  }
  const score = rubricScores.reduce((a, b) => a + b, 0);
  return { score: Math.round(score * 100) / 100, rubricScores };
}

export type SubmitState =
  | { canSubmit: true; nextVersion: number }
  | { canSubmit: false; reason: string };

export function submitState(dueAt: string, versionsSoFar: number, now: Date): SubmitState {
  if (new Date(dueAt).getTime() <= now.getTime()) {
    return { canSubmit: false, reason: "The due date has passed, so submissions are closed." };
  }
  if (versionsSoFar >= MAX_VERSIONS) {
    return { canSubmit: false, reason: "You’ve used your one resubmission." };
  }
  return { canSubmit: true, nextVersion: versionsSoFar + 1 };
}

const CONTENT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xlsm: "application/vnd.ms-excel.sheet.macroEnabled.12",
  xls: "application/vnd.ms-excel",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  csv: "text/csv",
  txt: "text/plain",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

/** What members may upload as homework: PDF, Excel or Word. */
export const SUBMISSION_ACCEPT = ".pdf,.xlsx,.xlsm,.xls,.docx,.doc";

export function extensionOf(fileName: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(fileName);
  return m ? m[1].toLowerCase() : "";
}

export function isAllowedSubmission(fileName: string): boolean {
  return SUBMISSION_ACCEPT.split(",").includes(`.${extensionOf(fileName)}`);
}

/** Content type from the extension, since browsers often send none for .xlsx. */
export function contentTypeFor(fileName: string): string {
  return CONTENT_TYPES[extensionOf(fileName)] ?? "application/octet-stream";
}

/** A storage-safe version of a file name that keeps it readable. */
export function safeFileName(fileName: string): string {
  const ext = extensionOf(fileName);
  const base = (ext ? fileName.slice(0, -(ext.length + 1)) : fileName)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 80);
  return `${base || "file"}${ext ? `.${ext}` : ""}`;
}

type SubmissionLike = { user_id: string; version: number };

/** Each member's latest submission (the one that gets graded). */
export function latestByUser<T extends SubmissionLike>(subs: T[]): Map<string, T> {
  const latest = new Map<string, T>();
  for (const s of subs) {
    const seen = latest.get(s.user_id);
    if (!seen || s.version > seen.version) latest.set(s.user_id, s);
  }
  return latest;
}

/** PostgREST returns a one-to-one embed as an object, older versions as an array. */
export function one<T>(embed: T | T[] | null | undefined): T | null {
  if (Array.isArray(embed)) return embed[0] ?? null;
  return embed ?? null;
}

export type HomeworkStatus = {
  label: string;
  tone: "neutral" | "gold" | "success" | "danger" | "navy";
};

const DUE_SOON_MS = 48 * 60 * 60 * 1000;

/** How an assignment stands for one member. */
export function memberStatus(
  dueAt: string,
  latest: { version: number; score?: number | null } | null,
  total: number,
  now: Date,
): HomeworkStatus {
  if (latest && latest.score !== null && latest.score !== undefined) {
    return { label: total ? `Graded ${latest.score}/${total}` : `Graded ${latest.score}`, tone: "success" };
  }
  if (latest) return { label: latest.version > 1 ? "Resubmitted" : "Submitted", tone: "navy" };
  const left = new Date(dueAt).getTime() - now.getTime();
  if (left <= 0) return { label: "Missing", tone: "danger" };
  if (left <= DUE_SOON_MS) return { label: "Due soon", tone: "gold" };
  return { label: "Not submitted", tone: "neutral" };
}

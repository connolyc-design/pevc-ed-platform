import { formatDateTime } from "@/lib/time";
import type { RubricItem } from "@/lib/homework";

export type Module = {
  id: string;
  slug: string;
  title: string;
  position: number;
  summary: string | null;
  publish_at: string | null;
};

export type Assignment = {
  id: string;
  module_id: string | null;
  title: string;
  instructions: string;
  due_at: string;
  publish_at: string | null;
  rubric: RubricItem[];
  student_file: string | null;
  student_file_name: string | null;
  key_file_name: string | null;
};

/** Columns members may read (the key's storage path is hidden at the column level). */
export const ASSIGNMENT_COLUMNS =
  "id, module_id, title, instructions, due_at, publish_at, rubric, student_file, student_file_name, key_file_name";

export type PublishStatus =
  | { kind: "published"; label: string }
  | { kind: "scheduled"; label: string }
  | { kind: "draft"; label: string };

export function publishStatus(publishAt: string | null, now: Date): PublishStatus {
  if (!publishAt) return { kind: "draft", label: "Draft" };
  if (new Date(publishAt).getTime() <= now.getTime()) return { kind: "published", label: "Published" };
  return { kind: "scheduled", label: `Publishes ${formatDateTime(publishAt)}` };
}

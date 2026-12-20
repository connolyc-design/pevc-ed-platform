export const RESOURCE_TYPES = [
  "deck",
  "reading",
  "guide",
  "notes",
  "cheatsheet",
  "answer_key",
  "interviewer_key",
] as const;

export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  deck: "Deck",
  reading: "Reading",
  guide: "Guide",
  notes: "Notes",
  cheatsheet: "Cheatsheet",
  answer_key: "Answer key",
  interviewer_key: "Interviewer key",
};

/** Keys that live in the library are always staff-only (the database checks this too). */
export const STAFF_ONLY_TYPES: ResourceType[] = ["answer_key", "interviewer_key"];

export function isResourceType(value: unknown): value is ResourceType {
  return RESOURCE_TYPES.includes(value as ResourceType);
}

export type LibraryItem = {
  key: string;
  title: string;
  description: string | null;
  type: ResourceType;
  moduleSlug: string | null;
  moduleTitle: string | null;
  href: string;
  external: boolean;
  staffOnly: boolean;
  resourceId?: string;
};

export type LibraryFilters = { q?: string; module?: string; type?: string };

/** Search by words in the title, description or module, then filter by module and type. */
export function filterLibrary(items: LibraryItem[], { q, module, type }: LibraryFilters) {
  const words = (q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (module && item.moduleSlug !== module) return false;
    if (type && item.type !== type) return false;
    if (!words.length) return true;
    const haystack = `${item.title} ${item.description ?? ""} ${item.moduleTitle ?? ""}`.toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}

import { answerKeyHref, fileHref } from "@/lib/files";
import type { LibraryItem, ResourceType } from "@/lib/resources";

export type ResourceRow = {
  id: string;
  title: string;
  description: string | null;
  type: ResourceType;
  storage_path: string | null;
  url: string | null;
  visibility: "members" | "staff";
  modules: { slug: string; title: string } | null;
};

export const RESOURCE_SELECT =
  "id, title, description, type, storage_path, url, visibility, modules(slug, title)";

export function resourceToItem(r: ResourceRow): LibraryItem {
  return {
    key: `r-${r.id}`,
    resourceId: r.id,
    title: r.title,
    description: r.description,
    type: r.type,
    moduleSlug: r.modules?.slug ?? null,
    moduleTitle: r.modules?.title ?? null,
    href: r.url ?? fileHref("materials", r.storage_path!),
    external: Boolean(r.url),
    staffOnly: r.visibility === "staff",
  };
}

/** A homework answer key shown in the library once the caller may open it. */
export function answerKeyItem(a: {
  id: string;
  title: string;
  modules: { slug: string; title: string } | null;
}, staffOnly: boolean): LibraryItem {
  return {
    key: `k-${a.id}`,
    title: `${a.title}: answer key`,
    description: null,
    type: "answer_key",
    moduleSlug: a.modules?.slug ?? null,
    moduleTitle: a.modules?.title ?? null,
    href: answerKeyHref(a.id),
    external: false,
    staffOnly,
  };
}

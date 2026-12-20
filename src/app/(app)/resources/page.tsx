import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { answerKeyItem, RESOURCE_SELECT, resourceToItem, type ResourceRow } from "@/lib/library";
import { filterLibrary, RESOURCE_TYPE_LABELS, RESOURCE_TYPES } from "@/lib/resources";
import { Button, Card, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { ResourceForm } from "./resource-form";
import { ResourceLink } from "./resource-link";

export default async function LibraryPage({ searchParams }: PageProps<"/resources">) {
  const profile = await requireProfile();
  const isAdmin = profile.role === "admin";
  const isStaff = profile.role !== "member";
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const filters = { q: one(sp.q), module: one(sp.module), type: one(sp.type) };

  const supabase = await createClient();
  const [{ data: resources }, { data: modules }, { data: keyed }] = await Promise.all([
    supabase.from("resources").select(RESOURCE_SELECT).order("title").returns<ResourceRow[]>(),
    supabase
      .from("modules")
      .select("id, slug, title")
      .order("position")
      .returns<{ id: string; slug: string; title: string }[]>(),
    // Homework answer keys: staff see all; members see each once its due date passes.
    supabase
      .from("assignments")
      .select("id, title, due_at, modules(slug, title)")
      .not("key_file_name", "is", null)
      .returns<{ id: string; title: string; due_at: string; modules: { slug: string; title: string } | null }[]>(),
  ]);

  const now = new Date().getTime();
  const keys = (keyed ?? [])
    .filter((a) => isStaff || new Date(a.due_at).getTime() <= now)
    .map((a) => answerKeyItem(a, isStaff && new Date(a.due_at).getTime() > now));
  const all = [...(resources ?? []).map(resourceToItem), ...keys].sort(
    (a, b) =>
      (a.moduleTitle ?? "~").localeCompare(b.moduleTitle ?? "~") || a.title.localeCompare(b.title),
  );
  const shown = filterLibrary(all, filters);
  const filtering = Boolean(filters.q || filters.module || filters.type);

  return (
    <div className="max-w-5xl">
      <PageTitle eyebrow="Resources" title="Library" />

      <form className="mb-6 grid gap-3 sm:grid-cols-[1fr_12rem_12rem_auto] sm:items-end" role="search">
        <label className="text-sm font-medium">
          Search
          <input name="q" defaultValue={filters.q} placeholder="Title or description" className={inputClass} />
        </label>
        <label className="text-sm font-medium">
          Module
          <select name="module" defaultValue={filters.module} className={inputClass}>
            <option value="">All modules</option>
            {(modules ?? []).map((m) => (
              <option key={m.id} value={m.slug}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Type
          <select name="type" defaultValue={filters.type} className={inputClass}>
            <option value="">All types</option>
            {RESOURCE_TYPES.filter((t) => isStaff || t !== "interviewer_key").map((t) => (
              <option key={t} value={t}>
                {RESOURCE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>

      <Card className="divide-y divide-rule px-5">
        <p className="py-3 text-sm text-ink/60 tabular-nums">
          {shown.length} of {all.length} {all.length === 1 ? "file" : "files"}
          {filtering && (
            <>
              {" · "}
              <a href="/resources" className="text-navy-500 underline-offset-4 hover:underline">
                Clear filters
              </a>
            </>
          )}
        </p>
        {shown.map((item) => (
          <div key={item.key} className="sm:grid sm:grid-cols-[10rem_1fr] sm:gap-4">
            <p className="pt-3 text-xs uppercase tracking-wider text-navy-500 sm:pt-4">
              {item.moduleTitle ?? "General"}
            </p>
            <ResourceLink item={item} canDelete={isAdmin} />
          </div>
        ))}
        {shown.length === 0 && (
          <p className="py-6 text-sm text-ink/60">
            {all.length ? "Nothing matches those filters." : "No files have been posted yet."}
          </p>
        )}
      </Card>

      {isAdmin && (
        <section className="mt-10">
          <SectionTitle>Add a resource</SectionTitle>
          <Card className="p-5">
            <ResourceForm modules={modules ?? []} />
          </Card>
        </section>
      )}
    </div>
  );
}

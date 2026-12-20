import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RESOURCE_SELECT, resourceToItem, type ResourceRow } from "@/lib/library";
import { publishStatus, type Module } from "@/lib/program";
import type { ResourceType } from "@/lib/resources";
import { formatDateTime } from "@/lib/time";
import { Badge, Card, Eyebrow, SectionTitle } from "@/components/ui";
import { ResourceForm } from "../../resources/resource-form";
import { ResourceLink } from "../../resources/resource-link";

const SECTIONS: { title: string; types: ResourceType[] }[] = [
  { title: "Deck", types: ["deck"] },
  { title: "Readings", types: ["reading", "guide"] },
  { title: "Notes and cheatsheets", types: ["notes", "cheatsheet"] },
  { title: "Keys", types: ["answer_key", "interviewer_key"] },
];

export default async function ModulePage({ params }: PageProps<"/modules/[slug]">) {
  const { slug } = await params;
  const profile = await requireProfile();
  const isAdmin = profile.role === "admin";
  const isStaff = profile.role !== "member";
  const supabase = await createClient();

  const { data: mod } = await supabase
    .from("modules")
    .select("id, slug, title, position, summary, publish_at")
    .eq("slug", slug)
    .maybeSingle<Module>();
  if (!mod) notFound();

  const [{ data: resources }, { data: assignments }] = await Promise.all([
    supabase
      .from("resources")
      .select(RESOURCE_SELECT)
      .eq("module_id", mod.id)
      .order("created_at")
      .returns<ResourceRow[]>(),
    supabase
      .from("assignments")
      .select("id, title, due_at, publish_at")
      .eq("module_id", mod.id)
      .order("due_at")
      .returns<{ id: string; title: string; due_at: string; publish_at: string | null }[]>(),
  ]);
  const items = (resources ?? []).map(resourceToItem);
  const now = new Date();
  const status = publishStatus(mod.publish_at, now);

  return (
    <div className="max-w-4xl">
      <Link href="/modules" className="text-sm text-navy-500 underline-offset-4 hover:underline">
        ← All modules
      </Link>
      <div className="mb-8 mt-4">
        <Eyebrow>Module {mod.position}</Eyebrow>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-3xl font-semibold text-navy-700">{mod.title}</h1>
          {isStaff && status.kind !== "published" && <Badge>{status.label}</Badge>}
        </div>
        {mod.summary && <p className="mt-2 text-ink/70">{mod.summary}</p>}
        <div className="mt-4 h-px w-12 bg-navy-700" />
      </div>

      <div className="space-y-8">
        {SECTIONS.map((section) => {
          const sectionItems = items.filter((i) => section.types.includes(i.type));
          // The deck section always shows; the others only when they have something.
          if (!sectionItems.length && section.title !== "Deck") return null;
          return (
            <section key={section.title}>
              <SectionTitle>{section.title}</SectionTitle>
              <Card className="divide-y divide-rule px-5">
                {sectionItems.length ? (
                  sectionItems.map((item) => (
                    <ResourceLink key={item.key} item={item} canDelete={isAdmin} />
                  ))
                ) : (
                  <p className="py-4 text-sm text-ink/60">The deck will be posted here.</p>
                )}
              </Card>
            </section>
          );
        })}

        <section>
          <SectionTitle>Homework</SectionTitle>
          <Card className="divide-y divide-rule px-5">
            {(assignments ?? []).length ? (
              (assignments ?? []).map((a) => {
                const aStatus = publishStatus(a.publish_at, now);
                return (
                  <div key={a.id} className="flex items-center justify-between gap-4 py-3">
                    <Link
                      href={`/homework/${a.id}`}
                      className="font-medium text-navy-500 underline-offset-4 hover:underline"
                    >
                      {a.title}
                    </Link>
                    <div className="flex items-center gap-2 text-sm text-ink/70 tabular-nums">
                      {isStaff && aStatus.kind !== "published" && <Badge>{aStatus.label}</Badge>}
                      Due {formatDateTime(a.due_at)}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="py-4 text-sm text-ink/60">No homework for this module yet.</p>
            )}
          </Card>
          {isAdmin && (
            <Link
              href={`/homework/new?module=${mod.id}`}
              className="mt-2 inline-block text-sm text-navy-500 underline-offset-4 hover:underline"
            >
              + New assignment for {mod.title}
            </Link>
          )}
        </section>

        <section>
          <SectionTitle>Practice questions</SectionTitle>
          <Card className="p-5 text-sm text-ink/60">
            Practice questions for this module arrive with the question bank in February.
          </Card>
        </section>

        {isAdmin && (
          <section>
            <SectionTitle>Add a resource to {mod.title}</SectionTitle>
            <Card className="p-5">
              <ResourceForm modules={[]} moduleId={mod.id} />
            </Card>
          </section>
        )}
      </div>
    </div>
  );
}

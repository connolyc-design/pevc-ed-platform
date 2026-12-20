import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { publishStatus, type Module } from "@/lib/program";
import { toClubInput } from "@/lib/time";
import { Badge, Card, PageTitle } from "@/components/ui";
import { setModulePublishDate } from "./actions";

export default async function ModulesPage() {
  const profile = await requireProfile();
  const isAdmin = profile.role === "admin";
  const supabase = await createClient();
  const { data } = await supabase
    .from("modules")
    .select("id, slug, title, position, summary, publish_at")
    .order("position")
    .returns<Module[]>();
  const modules = data ?? [];
  const now = new Date();

  return (
    <>
      <PageTitle eyebrow="Curriculum" title="Modules" />
      {isAdmin && (
        <p className="mb-6 max-w-2xl text-sm text-ink/70">
          Members see a module, its resources and its homework from its publish date on. Leave
          the date blank to keep a module as a draft. Times are Ann Arbor time.
        </p>
      )}
      {modules.length === 0 && (
        <Card className="max-w-xl p-6 text-sm text-ink/70">
          No modules are published yet. The first one will appear here before the session that
          covers it.
        </Card>
      )}
      <ol className="max-w-4xl space-y-3">
        {modules.map((m) => {
          const status = publishStatus(m.publish_at, now);
          return (
            <li key={m.id}>
              <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-[0.2em] text-navy-500 tabular-nums">
                    Module {m.position}
                  </p>
                  <Link
                    href={`/modules/${m.slug}`}
                    className="mt-1 block font-serif text-xl font-semibold text-navy-700 hover:underline"
                  >
                    {m.title}
                  </Link>
                  {m.summary && <p className="mt-1 text-sm text-ink/70">{m.summary}</p>}
                </div>
                {isAdmin ? (
                  <form
                    action={setModulePublishDate}
                    className="flex shrink-0 flex-wrap items-center gap-2 text-sm"
                  >
                    <input type="hidden" name="id" value={m.id} />
                    <Badge tone={status.kind === "published" ? "success" : status.kind === "scheduled" ? "navy" : "neutral"}>
                      {status.label}
                    </Badge>
                    <input
                      type="datetime-local"
                      name="publish_at"
                      defaultValue={toClubInput(m.publish_at)}
                      aria-label={`Publish date for ${m.title}`}
                      className="rounded-btn border border-rule bg-white px-2 py-1"
                    />
                    <button className="text-xs text-navy-500 underline-offset-4 hover:underline">Save</button>
                    {m.publish_at && (
                      <button name="clear" value="1" className="text-xs text-ink/60 underline-offset-4 hover:underline">
                        Unpublish
                      </button>
                    )}
                  </form>
                ) : (
                  profile.role === "grader" && status.kind !== "published" && <Badge>{status.label}</Badge>
                )}
              </Card>
            </li>
          );
        })}
      </ol>
    </>
  );
}

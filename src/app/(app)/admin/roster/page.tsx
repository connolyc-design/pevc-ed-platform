import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, PageTitle } from "@/components/ui";
import { AddForm } from "./add-form";
import { updateRosterEntry } from "./actions";

type RosterRow = {
  id: string;
  email: string;
  role: "admin" | "grader" | "member";
  active: boolean;
  cohorts: { name: string } | null;
};

export default async function RosterPage() {
  const me = await requireRole("admin");
  const supabase = await createClient();
  const [{ data: roster }, { data: profiles }, { data: cohorts }] = await Promise.all([
    supabase
      .from("roster")
      .select("id, email, role, active, cohorts(name)")
      .order("active", { ascending: false })
      .order("role")
      .order("email")
      .returns<RosterRow[]>(),
    supabase.from("profiles").select("email, full_name"),
    supabase.from("cohorts").select("id, name").order("year", { ascending: false }),
  ]);
  const names = new Map((profiles ?? []).map((p) => [p.email as string, p.full_name as string | null]));
  const rows = roster ?? [];
  const activeCount = rows.filter((r) => r.active).length;

  return (
    <>
      <PageTitle eyebrow="Admin" title="Roster" />

      <Card className="mb-8 max-w-3xl p-6">
        <h2 className="mb-4 font-medium">Add people</h2>
        <AddForm cohorts={cohorts ?? []} />
      </Card>

      <Card className="overflow-x-auto">
        <div className="border-b border-rule px-6 py-4 text-sm text-ink/70">
          {activeCount} active · {rows.length - activeCount} removed
        </div>
        <table className="w-full text-left text-sm tabular-nums">
          <thead className="text-xs uppercase tracking-wider text-navy-500">
            <tr>
              <th className="px-6 py-3 font-medium">Name</th>
              <th className="px-6 py-3 font-medium">Email</th>
              <th className="px-6 py-3 font-medium">Cohort</th>
              <th className="px-6 py-3 font-medium">Role</th>
              <th className="px-6 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isMe = r.email === me.email;
              return (
                <tr key={r.id} className={`border-t border-rule ${r.active ? "" : "text-ink/50"}`}>
                  <td className="px-6 py-3">
                    {names.get(r.email) ?? <span className="text-ink/50">Not signed in yet</span>}
                  </td>
                  <td className="px-6 py-3">{r.email}</td>
                  <td className="px-6 py-3">{r.cohorts?.name ?? "—"}</td>
                  <td className="px-6 py-3">
                    <form action={updateRosterEntry} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={r.id} />
                      <select
                        name="role"
                        defaultValue={r.role}
                        aria-label={`Role for ${r.email}`}
                        className="rounded-btn border border-rule bg-white px-2 py-1"
                      >
                        <option value="member">Member</option>
                        <option value="grader">Grader</option>
                        <option value="admin">Admin</option>
                      </select>
                      <button className="text-xs text-navy-500 underline-offset-4 hover:underline">
                        Save
                      </button>
                    </form>
                  </td>
                  <td className="px-6 py-3">
                    {isMe ? (
                      <span className="text-xs text-ink/50">You</span>
                    ) : (
                      <form action={updateRosterEntry}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="active" value={String(!r.active)} />
                        <button
                          className={`text-xs underline-offset-4 hover:underline ${r.active ? "text-danger" : "text-navy-500"}`}
                        >
                          {r.active ? "Remove" : "Restore"}
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}

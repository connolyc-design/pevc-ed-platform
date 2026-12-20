import type { LibraryItem } from "@/lib/resources";
import { RESOURCE_TYPE_LABELS } from "@/lib/resources";
import { Badge } from "@/components/ui";
import { deleteResource } from "./actions";

/** One file or link, with its type and, for admins, a delete button. */
export function ResourceLink({ item, canDelete }: { item: LibraryItem; canDelete: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <a
          href={item.href}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-navy-500 underline-offset-4 hover:underline"
        >
          {item.title}
          {item.external && <span aria-hidden> ↗</span>}
        </a>
        {item.description && <p className="text-sm text-ink/70">{item.description}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {item.staffOnly && <Badge tone="warning">Staff only</Badge>}
        <Badge>{RESOURCE_TYPE_LABELS[item.type]}</Badge>
        {canDelete && item.resourceId && (
          <form action={deleteResource}>
            <input type="hidden" name="id" value={item.resourceId} />
            <button className="text-xs text-danger underline-offset-4 hover:underline">Delete</button>
          </form>
        )}
      </div>
    </div>
  );
}

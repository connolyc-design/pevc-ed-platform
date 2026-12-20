// Every date in the program is in Ann Arbor time, whatever time zone the
// server runs in (Vercel runs in UTC).
export const CLUB_TIME_ZONE = "America/Detroit";

function parts(date: Date) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: CLUB_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const out: Record<string, number> = {};
  for (const p of fmt.formatToParts(date)) {
    if (p.type !== "literal") out[p.type] = Number(p.value);
  }
  return out as { year: number; month: number; day: number; hour: number; minute: number; second: number };
}

/** Minutes Ann Arbor is ahead of UTC at this instant (-300 in winter, -240 in summer). */
function offsetMinutes(date: Date) {
  const p = parts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

/**
 * Turns the value of an <input type="datetime-local"> ("2027-01-13T19:00"),
 * read as Ann Arbor time, into an ISO timestamp. Returns null for blank or
 * malformed input.
 */
export function fromClubInput(value: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec((value ?? "").trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi);
  // Guess with the offset at that wall time, then correct once for DST edges.
  let guess = wallAsUtc - offsetMinutes(new Date(wallAsUtc)) * 60000;
  guess = wallAsUtc - offsetMinutes(new Date(guess)) * 60000;
  return new Date(guess).toISOString();
}

/** The value for an <input type="datetime-local">, in Ann Arbor time. */
export function toClubInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const p = parts(new Date(iso));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** "Wed, Jan 13, 7:00 PM" in Ann Arbor time. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: CLUB_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

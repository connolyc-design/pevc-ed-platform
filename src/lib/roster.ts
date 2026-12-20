export type ParsedEmails = {
  /** Valid umich.edu addresses, lowercased, de-duplicated, in input order. */
  valid: string[];
  /** Email-like strings that are not umich.edu addresses. */
  rejected: string[];
};

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const UMICH = /^[a-z0-9._%+-]+@umich\.edu$/;

/**
 * Pulls email addresses out of pasted text or a CSV file: one per line,
 * comma- or space-separated, or inside other CSV columns such as names.
 */
export function parseEmails(text: string): ParsedEmails {
  const valid: string[] = [];
  const rejected: string[] = [];
  for (const match of text.match(EMAIL) ?? []) {
    const email = match.toLowerCase();
    if (UMICH.test(email)) {
      if (!valid.includes(email)) valid.push(email);
    } else if (!rejected.includes(email)) {
      rejected.push(email);
    }
  }
  return { valid, rejected };
}

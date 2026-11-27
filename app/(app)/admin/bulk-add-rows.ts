import type { BulkPerson } from "@/src/lib/bulk-people";
import type { DirectoryPerson } from "@/src/server/google-directory";

/**
 * Admin → Add person → Paste a list: each pasted person after the school directory lookup.
 * ready: has a usable email. pick: the name matched several school accounts. missing: no email found.
 */
export type BulkRowStatus = "ready" | "pick" | "missing";
export type BulkRow = { key: string; name: string; email: string; status: BulkRowStatus; options: DirectoryPerson[] };

type Search = (query: string) => Promise<DirectoryPerson[]>;

const LOOKUPS_AT_ONCE = 3;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isUsableEmail(email: string) {
  return EMAIL_SHAPE.test(email.trim());
}

export function rowStatus(row: Pick<BulkRow, "email" | "options">): BulkRowStatus {
  if (isUsableEmail(row.email)) return "ready";
  return row.options.length > 1 ? "pick" : "missing";
}

async function resolveOne(person: BulkPerson, index: number, search: Search | null): Promise<BulkRow> {
  const key = `${index}:${person.email ?? person.name ?? ""}`;
  const name = person.name ?? "";
  if (person.email) {
    // An email without a name: borrow the name from the directory when it knows the account.
    if (!person.name && search) {
      const match = (await search(person.email).catch(() => [])).find((entry) => entry.email === person.email);
      return { key, name: match?.name ?? "", email: person.email, status: "ready", options: [] };
    }
    return { key, name, email: person.email, status: "ready", options: [] };
  }
  if (!search) return { key, name, email: "", status: "missing", options: [] };
  const options = await search(name);
  if (options.length === 1 && options[0]) {
    return { key, name: options[0].name ?? name, email: options[0].email, status: "ready", options: [] };
  }
  return { key, name, email: "", status: options.length > 1 ? "pick" : "missing", options };
}

/** Looks up every pasted person (a few at a time), keeping the pasted order. A failed lookup leaves the row missing. */
export async function resolveBulkRows(people: BulkPerson[], search: Search | null): Promise<BulkRow[]> {
  const rows: BulkRow[] = new Array(people.length);
  let next = 0;
  async function worker() {
    while (next < people.length) {
      const index = next++;
      const person = people[index];
      if (!person) continue;
      rows[index] = await resolveOne(person, index, search).catch(() => ({
        key: `${index}:${person.name ?? ""}`,
        name: person.name ?? "",
        email: "",
        status: "missing" as const,
        options: []
      }));
    }
  }
  await Promise.all(Array.from({ length: Math.min(LOOKUPS_AT_ONCE, people.length) }, worker));
  return rows;
}

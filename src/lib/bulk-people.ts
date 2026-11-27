/**
 * Admin → Add person → Paste a list: one person per line, as a name, an email, or both
 * ("Name <email>", "Name, email", or two cells copied from a spreadsheet). A line of only
 * emails is split into one person each. Names without an email are looked up afterwards.
 */
export type BulkPerson = { name: string | null; email: string | null };

const EMAIL = /[^\s<>(),;:"'\[\]]+@[^\s<>(),;:"'\[\]]+\.[A-Za-z]{2,}/g;
const HEADER = /^\s*(full\s+)?name\s*[,\t;|]?\s*(e-?mail)?\s*$|^\s*e-?mail\s*$/i;

function cleanName(text: string): string | null {
  const name = text
    .replace(/[<>()"'\[\]|]/g, " ")
    .replace(/[,;:\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return name.length > 0 ? name : null;
}

function lineEntries(line: string): BulkPerson[] {
  const emails = line.match(EMAIL) ?? [];
  if (emails.length === 0) {
    const name = cleanName(line);
    return name ? [{ name, email: null }] : [];
  }
  // One email takes the rest of the line as its name; several emails on a line have no names.
  const name = emails.length === 1 ? cleanName(line.replace(EMAIL, " ")) : null;
  return emails.map((email) => ({ name, email: email.toLowerCase() }));
}

export function parseBulkPeople(text: string): BulkPerson[] {
  const seen = new Set<string>();
  const people: BulkPerson[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || HEADER.test(line)) continue;
    for (const person of lineEntries(line)) {
      const key = person.email ?? `name:${person.name?.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      people.push(person);
    }
  }
  return people;
}

import { PLATFORM_SUPER_ADMIN_EMAIL } from "@/src/lib/platform-admin";
import { prisma } from "@/src/lib/prisma";
import { SHOW_EDIT_NOTE_MAX, SHOW_RECORDINGS_FOLDER } from "@/src/lib/show-editor";
import {
  SHOW_EDIT_SOURCE_ROLES, sourceSelectionError, type ShowEditSource, type ShowEditSourceRole
} from "@/src/lib/show-editor-sources";

/**
 * A developer's test edit (scripts/create-test-show-edit.ts): the editing Mac edits it like any other, but it
 * is never attached to the show, scheduled or announced, and producers never see it. No API route makes one.
 */
export type TestShowEditInput = { showDate: string; sources: ShowEditSource[]; note: string | null; recomposite: boolean };

export const TEST_SHOW_EDIT_USAGE =
  'npx tsx scripts/create-test-show-edit.ts --date YYYY-MM-DD --source "Shows/<file>:<auto|program|M|L|R|ignore>" '
  + '[--source …] [--note "<text>"] [--recomposite] [--write]';

const VALUED = new Set(["--date", "--source", "--note"]);
const FLAGS = new Set(["--recomposite", "--write"]);

function refuse(message: string): never {
  throw new Error(`${message}\nUsage: ${TEST_SHOW_EDIT_USAGE}`);
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** `Shows/<path>:<role>`, split at the last colon. */
function parseSource(value: string): ShowEditSource {
  const colon = value.lastIndexOf(":");
  const role = colon >= 0 ? value.slice(colon + 1) : "";
  if (!(SHOW_EDIT_SOURCE_ROLES as readonly string[]).includes(role)) {
    refuse(`--source "${value}" needs a role after the last colon: one of ${SHOW_EDIT_SOURCE_ROLES.join(", ")}.`);
  }
  const path = value.slice(0, colon);
  const prefix = `${SHOW_RECORDINGS_FOLDER}/`;
  if (!path.startsWith(prefix) || path.length === prefix.length || path.includes("..") || path.includes("\\") || path.endsWith("/")) {
    refuse(`--source "${value}" must be a file path under ${prefix} on Drive.`);
  }
  return { path, role: role as ShowEditSourceRole };
}

/** The script's arguments; throws with the usage line on anything malformed. */
export function parseTestShowEditArgs(argv: string[]): { input: TestShowEditInput; write: boolean } {
  const values = new Map<string, string[]>();
  const flags = new Set<string>();
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (FLAGS.has(arg)) {
      if (flags.has(arg)) refuse(`${arg} was given twice.`);
      flags.add(arg);
    } else if (VALUED.has(arg)) {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith("--")) refuse(`${arg} needs a value.`);
      values.set(arg, [...(values.get(arg) ?? []), value]);
      index += 1;
    } else {
      refuse(`Unknown argument "${arg}".`);
    }
  }
  const dates = values.get("--date") ?? [];
  if (dates.length !== 1 || !isCalendarDate(dates[0])) refuse("Give exactly one --date as YYYY-MM-DD.");
  const rawSources = values.get("--source") ?? [];
  if (rawSources.length === 0) refuse("Give at least one --source.");
  const sources = rawSources.map(parseSource);
  const invalid = sourceSelectionError(sources);
  if (invalid) refuse(invalid);
  const notes = values.get("--note") ?? [];
  const note = notes[0]?.trim() ?? null;
  if (notes.length > 1 || note === "" || (note && note.length > SHOW_EDIT_NOTE_MAX)) {
    refuse(`Give at most one --note of 1–${SHOW_EDIT_NOTE_MAX} characters.`);
  }
  return {
    input: { showDate: dates[0], sources, note, recomposite: flags.has("--recomposite") },
    write: flags.has("--write")
  };
}

/** Queues the test edit under the super admin's account. Never checks for another edit of the date: it can't block one. */
export async function createTestShowEdit(input: TestShowEditInput) {
  if (!PLATFORM_SUPER_ADMIN_EMAIL) throw new Error("PLATFORM_SUPER_ADMIN_EMAIL isn't set; test edits are created under the super admin.");
  const users = await prisma.user.findMany({
    where: { email: { equals: PLATFORM_SUPER_ADMIN_EMAIL, mode: "insensitive" } }, select: { id: true }
  });
  const createdById = users[0]?.id;
  if (!createdById) throw new Error(`No Portal account for ${PLATFORM_SUPER_ADMIN_EMAIL}.`);
  return prisma.showEditJob.create({
    data: {
      showDate: input.showDate, sourcePaths: input.sources, note: input.note, recomposite: input.recomposite, createdById, isTest: true
    }
  });
}

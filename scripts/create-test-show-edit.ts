/**
 * Super admin only: queue a TEST automatic edit on the live Portal, to prove a new editor release on the studio
 * Mac. The active editor claims it like any other edit, but it is never attached to the show, scheduled on
 * YouTube or announced, its video and poster go under `Package Storage/Shows/_test/<date>/`, producers never
 * see it, and it never blocks (or is blocked by) the real edit for that date. Approve refuses it.
 *
 *   npx tsx scripts/create-test-show-edit.ts --date 2026-10-21 --source "Shows/InFocus Show 10-21-2026.mov:auto"          # dry run
 *   npx tsx scripts/create-test-show-edit.ts --date 2026-10-21 --source "Shows/InFocus Show 10-21-2026.mov:auto" --write  # queues it
 *
 * Repeat --source for several recordings (role after the last colon: auto, program, M, L, R or ignore); optional
 * --note "<text>" and --recomposite. Needs DATABASE_URL and PLATFORM_SUPER_ADMIN_EMAIL in the environment (tsx
 * doesn't load .env.local), and the `isTest` column (prisma db push) on that database.
 */
import { prisma } from "@/src/lib/prisma";
import { createTestShowEdit, parseTestShowEditArgs } from "@/src/server/show-editor-test-jobs";

async function main() {
  const { input, write } = parseTestShowEditArgs(process.argv.slice(2));
  console.log(`Test edit for ${input.showDate}:`, JSON.stringify(input, null, 2));
  if (!write) {
    console.log("Dry run. Pass --write to queue it.");
    return;
  }
  // Only --write opens the database, so a dry run or a refused argument never touches it.
  try {
    const job = await createTestShowEdit(input);
    console.log(`Queued test edit ${job.id} (${job.status}).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

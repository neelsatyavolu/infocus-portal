/**
 * One-time backfill for ApplicationRound.reviewerIds: every round created before the column
 * existed gets today's executive producers and super admin, so execs added later never see it.
 * Only rounds with an empty list are touched, so it is safe to run again.
 *
 *   npx tsx scripts/backfill-round-reviewers.ts           # dry run: prints counts only
 *   npx tsx scripts/backfill-round-reviewers.ts --write   # saves
 *
 * Run it after `prisma db push` and before any new exec gets the role. PLATFORM_SUPER_ADMIN_EMAIL
 * must be in the environment (it lives only in .env.local, which tsx doesn't load), or the super
 * admin is left out. Ran on production Dec 8, 2026.
 */
import { prisma } from "@/src/lib/prisma";
import { listVoters } from "@/src/server/applications/access";

async function main() {
  const write = process.argv.includes("--write");
  const reviewerIds = (await listVoters()).map((voter) => voter.id);
  if (reviewerIds.length === 0) throw new Error("No executive producers found; refusing to lock every round.");
  const rounds = await prisma.applicationRound.findMany({ where: { reviewerIds: { isEmpty: true } }, select: { id: true } });
  console.log(`${rounds.length} round(s) without reviewers; ${reviewerIds.length} current exec(s).`);
  if (!write) {
    console.log("Dry run. Pass --write to save.");
    return;
  }
  const { count } = await prisma.applicationRound.updateMany({ where: { reviewerIds: { isEmpty: true } }, data: { reviewerIds } });
  console.log(`Updated ${count} round(s).`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

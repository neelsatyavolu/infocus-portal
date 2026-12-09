import { createHmac } from "node:crypto";
import { HARVEST_CONTEST, type HarvestContest } from "@/src/lib/thanksgiving-board";
import { harvestHourFromSeed, type HarvestHour } from "@/src/lib/thanksgiving-harvest-hour";

/**
 * The contest's harvest hour (src/lib/thanksgiving-harvest-hour.ts), derived from the app's auth
 * secret and the contest's year so it stays the same on every Worker, changes each year, and
 * can't be read from the open-source code.
 */
export function harvestHour(contest: HarvestContest = HARVEST_CONTEST): HarvestHour {
  const secret = process.env.APP_AUTH_SECRET || "local-development";
  const digest = createHmac("sha256", secret).update(`thanksgiving-harvest-hour-${contest.year}`).digest();
  return harvestHourFromSeed(digest.readUInt32BE(0), contest.harvestHourWindow);
}

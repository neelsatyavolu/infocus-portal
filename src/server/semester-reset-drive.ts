import { driveFetch } from "@/src/lib/nas-storage";
import { cycleFolderAction, showItemDateKey } from "@/src/lib/semester-reset";
import { driveListing } from "@/src/server/show-editor-drive";

/** Drive folders a semester reset clears. */
const CYCLE_FOLDER = (cycleNumber: number) => `Package Storage/Cycle ${cycleNumber}`;
const SHOW_RECORDINGS = "Shows";
const EDITED_SHOWS = "Package Storage/Shows";
const CONCURRENCY = 4;

export type DriveCleanup = { recycled: number; failed: string[]; shows: number };

/** Moves a file or folder to the Drive Recycle bin (emptied after 30 days). */
async function nasRecycle(path: string) {
  const res = await driveFetch(`/api/service/recycle?path=${encodeURIComponent(path)}`, {
    method: "POST",
    signal: AbortSignal.timeout(60_000)
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`Drive recycle failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  }
}

/** Every path under `root` to recycle, leaving `keepDirs` and the folders on the way to them. */
async function cycleFolderTargets(root: string, keepDirs: ReadonlySet<string>): Promise<string[]> {
  const items = await driveListing(root).catch((error: unknown) => {
    // A cycle with no uploads has no folder.
    if (error instanceof Error && error.message.includes(" 404 ")) return [];
    throw error;
  });
  const nested = await Promise.all(
    items.map(async (item) => {
      const action = cycleFolderAction(item.path, keepDirs);
      if (action === "keep") return [];
      if (action === "open" && item.isDir) return cycleFolderTargets(item.path, keepDirs);
      return [item.path];
    })
  );
  return nested.flat();
}

/** The semester's show recordings (`Shows/`) and edited shows (`Package Storage/Shows/<date>`). */
async function showTargets(start: string, end: string): Promise<string[]> {
  const lists = await Promise.all([driveListing(SHOW_RECORDINGS), driveListing(EDITED_SHOWS).catch(() => [])]);
  return lists.flat().flatMap((item) => {
    const day = showItemDateKey(item.name, item.mtime);
    return day && day >= start && day <= end ? [item.path] : [];
  });
}

async function recycleAll(paths: string[]): Promise<Omit<DriveCleanup, "shows">> {
  const failed: string[] = [];
  let recycled = 0;
  for (let index = 0; index < paths.length; index += CONCURRENCY) {
    await Promise.all(
      paths.slice(index, index + CONCURRENCY).map((path) =>
        nasRecycle(path).then(
          () => {
            recycled += 1;
          },
          (error: unknown) => {
            console.error(`semester reset: couldn't recycle ${path}`, error);
            failed.push(path);
          }
        )
      )
    );
  }
  return { recycled, failed };
}

/**
 * After a reset: everything in the semester's cycle folders except the kept (unaired) Final Cut
 * folders, and, when picked, the semester's shows, go to the Drive Recycle bin.
 */
type DriveCleanupInput = {
  cycleNumbers: number[];
  keepDirs: ReadonlySet<string>;
  shows: { start: string; end: string } | null;
};

/** The Drive paths a cleanup would recycle: cycle folder contents, then shows. */
export async function semesterDriveTargets(input: DriveCleanupInput) {
  const [folders, shows] = await Promise.all([
    Promise.all(input.cycleNumbers.map((cycleNumber) => cycleFolderTargets(CYCLE_FOLDER(cycleNumber), input.keepDirs))),
    input.shows ? showTargets(input.shows.start, input.shows.end) : Promise.resolve([])
  ]);
  return { folders: folders.flat(), shows };
}

export async function cleanUpSemesterDrive(input: DriveCleanupInput): Promise<DriveCleanup> {
  const { folders, shows } = await semesterDriveTargets(input);
  return { ...(await recycleAll([...folders, ...shows])), shows: shows.length };
}

/** How many show items a reset would recycle, for the preview; null when Drive can't be read. */
export async function countSemesterShows(start: string, end: string): Promise<number | null> {
  return showTargets(start, end).then(
    (paths) => paths.length,
    (error: unknown) => {
      console.error("semester reset preview: couldn't list shows", error);
      return null;
    }
  );
}

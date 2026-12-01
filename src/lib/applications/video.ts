/**
 * The applicant's short video. It uploads straight to InFocus Drive (no MediaItem) into a folder
 * that belongs to one applicant in one round; Application.answers.video keeps its Drive path.
 * Drive only accepts paths under "Package Storage/" or "Package Cycles/" (docs/NAS-STORAGE.md).
 *
 * Private: the ".ifd-" prefix hides the folder from Drive listings and search, and on the NAS it is
 * owned by the Drive service account with mode 700 and a default ACL for that account only, so
 * students can't open it on the website, the Mac app or SMB. Only signed service tokens reach it.
 */

export const VIDEO_MAX_BYTES = 2 * 1024 * 1024 * 1024;
export const VIDEO_EXTENSIONS = ["mp4", "mov", "m4v", "webm"] as const;
/** Phones round a 60-second clip up a little; allow that much over the limit. */
export const VIDEO_LENGTH_GRACE_SECONDS = 0.5;

const ROOT = "Package Storage/.ifd-applications";
/** Where the first uploads went (Nov 30, 2026); locked down the same way, still accepted. */
const LEGACY_ROOT = "Package Storage/Applications";

export function applicationVideoDir(roundId: string, userId: string) {
  return `${ROOT}/${roundId}/${userId}`;
}

/** "mp4" from "My Clip.MP4"; null when it isn't a video type we accept. */
export function videoExtension(fileName: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return (VIDEO_EXTENSIONS as readonly string[]).includes(ext) ? ext : null;
}

/** True only for a file directly inside this applicant's own folder for this round. */
export function isOwnVideoPath(path: string, roundId: string, userId: string) {
  return [ROOT, LEGACY_ROOT].some((root) => {
    const dir = `${root}/${roundId}/${userId}/`;
    if (!path.startsWith(dir)) return false;
    const leaf = path.slice(dir.length);
    return /^[A-Za-z0-9-]+\.[a-z0-9]+$/.test(leaf) && videoExtension(leaf) !== null;
  });
}

/** "0:52" from 52.3. */
export function formatVideoLength(seconds: number) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

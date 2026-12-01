import { nasDeriveWebPlaybackUrl, nasMintDownloadUrl } from "@/src/lib/nas-storage";
import type { VideoAnswer } from "@/src/lib/applications/answers";

const PLAYBACK_TTL_SECONDS = 60 * 60;

/** A short-lived playback URL for an applicant's video; null when there's none or Drive can't sign it. */
export async function applicationVideoUrl(video: VideoAnswer | null): Promise<string | null> {
  if (!video) return null;
  try {
    return nasDeriveWebPlaybackUrl(await nasMintDownloadUrl(video.path, PLAYBACK_TTL_SECONDS));
  } catch (error) {
    console.error("[applications] video playback link failed", error);
    return null;
  }
}

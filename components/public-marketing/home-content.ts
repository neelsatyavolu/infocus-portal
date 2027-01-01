import { IPHONE_APPS_RELEASED, NEWS_IPHONE_APP_URL, PORTAL_IPHONE_APP_URL } from "@/src/lib/app-links";
import { equipmentAppOrigin } from "@/src/lib/hosts";
import { MAC_APP_DOWNLOAD_URL } from "@/src/lib/mac-app-bridge";

/**
 * The hero's Equipment button (beside "Open InFocus Portal", as the user asked). Built per
 * request so it follows the environment: the equipment host in production, /equipment locally.
 */
export function homeEquipmentHref(): string {
  return process.env.NODE_ENV === "production" ? equipmentAppOrigin() : "/equipment";
}

/** The five stages of a package, in order. `id` is the section's anchor and its timeline name. */
export const homeStages = [
  { id: "pitch", label: "Pitch" },
  { id: "contact", label: "Contact" },
  { id: "roll", label: "A/B-roll" },
  { id: "initial", label: "Initial Cut" },
  { id: "final", label: "Final Cut" }
] as const;

export type HomeStageId = (typeof homeStages)[number]["id"];

/** Features that need a sentence, not a picture. */
export const homeExtras = [
  { title: "Cycle Dates", description: "When every stage is due, and how many days you have left." },
  { title: "Class Board", description: "A race between all the packages, up on the classroom TV." },
  { title: "Package of the Cycle", description: "Executive producers vote, and it has to be unanimous." },
  { title: "Notifications", description: "An email or a push when something is waiting on you." },
  { title: "Managers", description: "Students who run equipment, livestreams, the website or social media." },
  { title: "Applications", description: "Where you apply to be a producer or a manager." },
  { title: "Member notes", description: "Producers keep notes on how everyone is doing each cycle." },
  { title: "Wrapped", description: "Your first semester in slides, like Spotify Wrapped." }
] as const;

export const homeApps = [
  {
    title: "InFocus for Mac",
    description: "The Portal in its own window, with InFocus Drive in Finder.",
    href: MAC_APP_DOWNLOAD_URL,
    action: "Download",
    released: true
  },
  {
    title: "InFocus Portal for iPhone",
    description: "Packages, the calendar, grades and messages on your phone.",
    href: PORTAL_IPHONE_APP_URL,
    action: "App Store",
    released: IPHONE_APPS_RELEASED
  },
  {
    title: "InFocus News for iPhone",
    description: "For everyone else. Watch every show and story, and live games.",
    href: NEWS_IPHONE_APP_URL,
    action: "App Store",
    released: IPHONE_APPS_RELEASED
  }
] as const;

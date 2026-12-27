import type { ShowEditDebugLog } from "@/src/lib/show-editor-debug-logs";
import type { ShowEditSource, ShowEditSourceRole } from "@/src/lib/show-editor-sources";

/**
 * Automatic show editing (client-safe): statuses, limits, views and the small rules the server
 * and the panel share. Server logic lives in src/server/show-editor.ts; the editing Mac is the
 * infocus-editor project, which polls /api/service/show-editor/*.
 */

export const SHOW_EDIT_STATUSES = ["QUEUED", "RUNNING", "REVIEW", "PUBLISHED", "FAILED", "CANCELLED"] as const;
export type ShowEditStatus = (typeof SHOW_EDIT_STATUSES)[number];

/** Jobs that block starting another edit of the same show. */
export const UNFINISHED_SHOW_EDIT_STATUSES: readonly ShowEditStatus[] = ["QUEUED", "RUNNING", "REVIEW"];

export const SHOW_EDIT_STAGES = ["download", "analyze", "graphics", "audio", "build", "render", "check", "upload", "fix"] as const;
export type ShowEditStage = (typeof SHOW_EDIT_STAGES)[number];

export const SHOW_EDIT_STAGE_LABELS: Record<ShowEditStage, string> = {
  download: "Downloading the recording",
  analyze: "Finding the takes",
  graphics: "Making fresh graphics",
  audio: "Levelling the audio",
  build: "Building the timeline",
  render: "Rendering",
  check: "Checking the render",
  upload: "Uploading to Drive",
  fix: "Applying the fix"
};

/** Folder (Drive share path) the switcher's recordings land in. */
export const SHOW_RECORDINGS_FOLDER = "Shows";
export const SHOW_EDIT_NOTE_MAX = 500;
export const SHOW_EDIT_FIX_MAX = 1000;
/** A recording whose size or time changed this recently may still be copying to the NAS. */
export const RECORDING_STABLE_MS = 2 * 60_000;
/** RUNNING with no heartbeat or progress for this long: the Mac slept or went away. */
export const SHOW_EDIT_STALE_MS = 15 * 60_000;
/** A stale job is retried until this many attempts have been used, then it fails. */
export const SHOW_EDIT_MAX_ATTEMPT = 2;
export const EDITOR_ONLINE_MS = 3 * 60_000;
/** Newest files across `Shows/` and its subfolders. */
export const MAX_LISTED_RECORDINGS = 60;
/** How many of the newest subfolders of `Shows/` are opened. */
export const MAX_LISTED_FOLDERS = 12;

const RECORDING_EXTENSIONS = /\.(mov|mp4)$/i;

export type ShowRecording = {
  path: string;
  name: string;
  size: number;
  modifiedAt: string;
  /** Unchanged for RECORDING_STABLE_MS, so it has finished copying. */
  stable: boolean;
  /** The subfolder of `Shows/` it's in (e.g. "Shows/InFocus Show 10-22-2026"), or null when it's loose in `Shows/`. */
  folder: string | null;
};

export type DriveListItem = { name: string; path: string; isDir: boolean; size: number; mtime: string };

export type ShowEditDecision = { kind: string; detail: string; flagged: boolean };

export type ShowEditMessage = { from: "producer" | "editor"; text: string; at: string; version?: number };

export type EditorHealth = { ok: boolean; problems: string[] };

export type ShowEditView = {
  id: string;
  showDate: string;
  sources: ShowEditSource[];
  status: ShowEditStatus;
  stage: ShowEditStage | null;
  message: string | null;
  note: string | null;
  /** "Re-set the anchors on the virtual set" was ticked for this edit. */
  recomposite: boolean;
  /** The publish time picked with the instructions (ISO); null means the usual 8:30 AM on show day. */
  publishAt: string | null;
  /** A developer's test run: never attached to the show, scheduled or announced. */
  isTest: boolean;
  outputNasPath: string | null;
  decisions: ShowEditDecision[];
  checks: Record<string, unknown> | null;
  needsReview: boolean;
  costUsd: number | null;
  attempt: number;
  error: string | null;
  cancelRequested: boolean;
  pendingFix: string | null;
  conversation: ShowEditMessage[];
  version: number;
  /** Each run's debug bundle, newest first; the newest few have a download link. */
  debugLogs: ShowEditDebugLog[];
  createdAt: string;
  heartbeatAt: string | null;
  finishedAt: string | null;
};

export type ShowEditWorker = {
  online: boolean;
  lastSeenAt: string | null;
  busy: boolean;
  version: string | null;
  health: EditorHealth | null;
};

/** AI subscriptions the editor can run on (signed in on someone's computer, never an API key). */
export const SHOW_EDIT_BACKENDS = ["claude", "codex", "grok"] as const;
/** Until a producer saves an order: Codex (gpt-6.1-sol low) first, then Claude (Sonnet 5.5 high). */
export const SHOW_EDIT_DEFAULT_AGENT_ORDER = ["codex", "claude", "grok"] as const;

/** The saved order's known names, once each; the default when none are left. */
export function agentOrderOf(value: unknown): ShowEditBackend[] {
  if (!Array.isArray(value)) return [...SHOW_EDIT_DEFAULT_AGENT_ORDER];
  const order = value.filter((name): name is ShowEditBackend => SHOW_EDIT_BACKENDS.includes(name as ShowEditBackend));
  return order.length > 0 ? [...new Set(order)] : [...SHOW_EDIT_DEFAULT_AGENT_ORDER];
}
export type ShowEditBackend = (typeof SHOW_EDIT_BACKENDS)[number];
export const SHOW_EDIT_BACKEND_LABELS: Record<ShowEditBackend, string> = { claude: "Claude", codex: "Codex", grok: "Grok" };

/** What the Mac reports for each backend in its heartbeat. */
export type EditorBackendStatus = { name: ShowEditBackend; connected: boolean; detail: string };

/** The latest "Connect AI account" code for one backend. */
export type PairingStatus = {
  deviceId: string;
  backend: ShowEditBackend;
  status: "waiting" | "sent" | "connected" | "failed";
  error: string | null;
  expiresAt: string;
};

/** No 0/O, 1/I/L: the code is read off one screen and typed on another. */
export const PAIRING_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const PAIRING_CODE_LENGTH = 8;
export const PAIRING_TTL_MS = 10 * 60_000;
/** Sealed sign-ins the Mac hasn't acknowledged are deleted after this long. */
export const PAIRING_CIPHERTEXT_TTL_MS = 60 * 60_000;
// Room for a 48 KB auth.json sealed with X25519 + ML-KEM-768 (about 1.5k characters more than a sealed box).
export const PAIRING_CIPHERTEXT_MAX = 72_000;

/** "ABCD2345" → "ABCD-2345". */
export function formatPairingCode(code: string) {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** What someone typed → the 8 bare characters, or null when it can't be a code. */
export function normalizePairingCode(input: string) {
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== PAIRING_CODE_LENGTH) return null;
  return [...code].every((char) => PAIRING_CODE_ALPHABET.includes(char)) ? code : null;
}

/** Remote commands producers can send the editing Mac. */
export const SHOW_EDITOR_COMMANDS = ["doctor", "update", "restart", "repair", "logs", "always-on", "normal-power"] as const;
export type ShowEditorCommandKind = (typeof SHOW_EDITOR_COMMANDS)[number];
export const SHOW_EDITOR_COMMAND_LABELS: Record<ShowEditorCommandKind, string> = {
  doctor: "Run health check",
  update: "Update now",
  restart: "Restart",
  repair: "Repair",
  logs: "Show log",
  // Never sleep (lid closed too), no auto-logout, no macOS update restarts; or back to macOS's own settings.
  "always-on": "Keep awake always",
  "normal-power": "Normal sleep"
};
export const SHOW_EDITOR_COMMAND_OUTPUT_MAX = 4000;
/**
 * The super admin's signed remote commands (kind `shell:<payload>.<signature>`). Nothing in the Portal makes or shows
 * them: scripts/editor-shell.mjs writes them to the database, and only a dedicated Mac with the admin key runs them.
 */
export const SHELL_COMMAND_PREFIX = "shell:";
export const SHOW_EDITOR_COMMAND_HISTORY = 20;

export type ShowEditorCommandView = {
  id: string;
  deviceId: string;
  kind: ShowEditorCommandKind;
  status: "PENDING" | "SENT" | "DONE" | "FAILED";
  output: string | null;
  createdAt: string;
  finishedAt: string | null;
};

export const SHOW_EDITOR_HOUSE_RULES_MAX = 20_000;
/** A look's key: "" is the regular look, else a seasonal theme ("christmas"). */
export const SHOW_EDITOR_THEME_PATTERN = /^[a-z]{0,30}$/;
/** An intro file name in a look's "03 Intro & Outro" folder: a plain .mp4 or .mov name, no folders. */
export const SHOW_EDITOR_INTRO_FILE_PATTERN = /^(?!\.)[^/\\]{1,196}\.(mp4|mov)$/i;
export const SHOW_EDITOR_INTRO_LOOKS: Record<string, string> = { "": "Regular", halloween: "Halloween", thanksgiving: "Thanksgiving", christmas: "Christmas" };

/** The intro picked for each look ({ christmas: "<file>" }), keeping only valid looks and file names. */
export function introPicksOf(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([look, file]) =>
    SHOW_EDITOR_THEME_PATTERN.test(look) && typeof file === "string" && SHOW_EDITOR_INTRO_FILE_PATTERN.test(file)));
}

export type IntroLook = { look: string; label: string; files: string[]; pick: string | null; missing: boolean };

/**
 * The looks the intro picker shows: every look the machine has intros for, plus any look with a pick, regular and
 * seasons first. `missing` is a pick the machine doesn't have (the editor then uses that look's usual intro).
 */
export function introLooks(installed: Record<string, string[]>, picks: Record<string, string>): IntroLook[] {
  const order = Object.keys(SHOW_EDITOR_INTRO_LOOKS);
  const looks = [...new Set([...Object.keys(installed), ...Object.keys(picks)])]
    .sort((a, b) => (order.indexOf(a) + 1 || order.length + 1) - (order.indexOf(b) + 1 || order.length + 1) || a.localeCompare(b));
  return looks.map((look) => {
    // Own properties only: a look such as "constructor" must not read Object.prototype.
    const files = Object.hasOwn(installed, look) ? installed[look] : [];
    const pick = Object.hasOwn(picks, look) ? picks[look] : null;
    return {
      look, label: Object.hasOwn(SHOW_EDITOR_INTRO_LOOKS, look) ? SHOW_EDITOR_INTRO_LOOKS[look] : look.charAt(0).toUpperCase() + look.slice(1),
      files, pick, missing: pick !== null && !files.includes(pick)
    };
  });
}

/** The intro files a machine has for each look ({ christmas: ["<file>", …] }), keeping only valid ones. */
export function installedIntrosOf(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([look, files]) => {
    if (!SHOW_EDITOR_THEME_PATTERN.test(look) || !Array.isArray(files)) return [];
    const valid = files.filter((file): file is string => typeof file === "string" && SHOW_EDITOR_INTRO_FILE_PATTERN.test(file));
    return valid.length > 0 ? [[look, valid]] : [];
  }));
}
export const SHOW_EDITOR_VERSION_PATTERN = /^v\d+\.\d+\.\d+$/;
export const LINK_TTL_MS = 15 * 60_000;
export const LINK_POLL_INTERVAL_S = 5;

/** What producers set on the Editing tab; null means "use the SHOW_EDITOR_* env fallback". */
export type ShowEditorSettingsView = {
  autoStart: boolean;
  autoPublish: boolean;
  targetVersion: string | null;
  agentOrder: ShowEditBackend[];
  /** The saved rules, or null while the editor uses its built-in default. */
  houseRules: string | null;
  /** The intro file picked for each look; a look missing here uses its usual intro. */
  intros: Record<string, string>;
  updatedAt: string | null;
};

/** With auto-start on: the recordings it would start this show from, and whether they've settled. */
export type AutoStartPreview = { files: { path: string; role: ShowEditSourceRole }[]; ready: boolean; readyAt: string | null; error: string | null };

export const SHOW_EDITOR_MACHINE_KINDS = ["dedicated", "personal"] as const;
export type ShowEditorMachineKind = (typeof SHOW_EDITOR_MACHINE_KINDS)[number];
/** The legacy SHOW_EDITOR_TOKEN counts as a machine with this id and name. */
export const LEGACY_EDITOR_DEVICE_ID = "legacy";

/** One linked editing machine, as the panel shows it. */
export type ShowEditorDeviceView = {
  id: string;
  name: string;
  kind: ShowEditorMachineKind;
  active: boolean;
  online: boolean;
  linkedAt: string;
  lastSeenAt: string | null;
  version: string | null;
  busy: boolean;
  health: EditorHealth | null;
  backends: EditorBackendStatus[];
  /** The intro files the machine has installed for each look, from its heartbeat. */
  intros: Record<string, string[]>;
};

export type ShowEditState = {
  /** The active machine's status (offline when there is none). */
  worker: ShowEditWorker;
  /** Every linked machine, active first. */
  devices: ShowEditorDeviceView[];
  /** A queued fix waiting for the (offline) machine that made the edit. */
  waitingFor: string | null;
  settings: ShowEditorSettingsView;
  commands: ShowEditorCommandView[];
  pairings: PairingStatus[];
  recordings: ShowRecording[];
  recordingsError: string | null;
  /** The packages queued for this show in the Publishing Queue, in order; `ready` once its final cut is uploaded. */
  packages: QueuedPackageView[];
  /** Announcements in the show's script (Teleprompter A2); null when the show has no script yet. */
  announcements: number | null;
  job: ShowEditView | null;
  /** The show's YouTube publication status (DRAFT until scheduled), or null when nothing was uploaded. */
  publicationStatus: string | null;
  /** At REVIEW while the edited file is the show's draft, and after it was sent to YouTube: playable links for it. */
  preview: { videoUrl: string; posterUrl: string | null } | null;
  /** Once the show was sent to YouTube (whichever file): where it stands there. */
  published: ShowEditPublished | null;
  /** Same condition: what Approve & schedule would schedule. */
  approve: ShowEditApprovePreview | null;
  autoStart: AutoStartPreview | null;
  /** The show manager is editing this show by hand; filled in by the route for the viewer. */
  manualEdit?: ShowManualEditView;
};

/** "Editing this show by hand": no automatic edit starts for it. `canSet` is for the viewer (show manager or admin). */
export type ShowManualEditView = { on: boolean; setByName: string | null; setAt: string | null; canSet: boolean };

export type QueuedPackageView = { title: string; ready: boolean };

/**
 * The line beside Start about this show's packages. Nothing queued is a warning, not a stop: some shows have no
 * package, and if the anchors throw to one, the editor puts a placeholder there and flags it.
 */
export function packageNote(packages: QueuedPackageView[]): { tone: "warning" | "info"; text: string } {
  if (packages.length === 0) {
    return {
      tone: "warning",
      text: "No package is queued for this show. If the anchors throw to one, queue it in the Publishing Queue before you start; otherwise the editor puts a placeholder there and flags it."
    };
  }
  const missing = packages.filter((pkg) => !pkg.ready);
  if (missing.length > 0) {
    const names = missing.map((pkg) => `“${pkg.title}”`).join(", ");
    return {
      tone: "warning",
      text: `${names} ${missing.length === 1 ? "is" : "are"} queued but ${missing.length === 1 ? "has" : "have"} no final cut uploaded, so the editor can't use ${missing.length === 1 ? "it" : "them"}. Upload the final cut in the Publishing Queue first.`
    };
  }
  const names = packages.map((pkg) => `“${pkg.title}”`).join(", ");
  return { tone: "info", text: `${packages.length === 1 ? "Package" : "Packages"} from the Publishing Queue: ${names}.` };
}

/**
 * The line beside Start about this show's announcements. A warning, not a stop: without a script the editor uses
 * the submitted announcements, and some shows have none.
 */
export function announcementNote(count: number | null): { tone: "warning" | "info"; text: string } {
  if (count === null) {
    return {
      tone: "warning",
      text: "This show has no Teleprompter script yet, so the editor will use the announcements as they were submitted. Each card is made from that text."
    };
  }
  if (count === 0) {
    return {
      tone: "warning",
      text: "The show's script has no announcements in A2. If the anchors read any, add them in the Teleprompter before you start: each card is made from that text."
    };
  }
  return { tone: "info", text: `${count === 1 ? "1 announcement" : `${count} announcements`} in the show's script (A2).` };
}

/** Upload show's default title and publish time (ISO); `problem` says why Approve can't use them yet. */
export type ShowEditApprovePreview = { title: string; publishAt: string; problem: string | null };

/** The show on YouTube: its publication status, when it goes public, and its watch link once YouTube has it. */
export type ShowEditPublished = { status: string; publishAt: string; youtubeUrl: string | null };

/** One Drive folder listing → its recordings, newest first. `folder` is set for a subfolder of `Shows/`. */
export function recordingsFromListing(items: DriveListItem[], now = new Date(), folder: string | null = null): ShowRecording[] {
  return items
    .filter((item) => !item.isDir && RECORDING_EXTENSIONS.test(item.name) && !item.name.startsWith("."))
    .map((item) => {
      const modified = new Date(item.mtime);
      const valid = !Number.isNaN(modified.getTime());
      return {
        path: item.path,
        name: item.name,
        size: item.size,
        modifiedAt: valid ? modified.toISOString() : new Date(0).toISOString(),
        stable: valid && now.getTime() - modified.getTime() > RECORDING_STABLE_MS,
        folder
      };
    })
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt))
    .slice(0, MAX_LISTED_RECORDINGS);
}

/**
 * A path the picker can list: a file in `Shows/` or one subfolder down, with no `..`, `.`, empty parts or
 * backslashes. The server also checks the Drive listing before minting a preview link.
 */
export function isShowRecordingPath(path: string) {
  if (path.length > 512 || path.includes("\\")) return false;
  const parts = path.split("/");
  if (parts[0] !== SHOW_RECORDINGS_FOLDER || parts.length < 2 || parts.length > 3) return false;
  return parts.slice(1).every((part) => part.trim() !== "" && part !== "." && part !== "..");
}

export function editorOnline(lastSeenAt: Date | string | null | undefined, now = new Date()) {
  if (!lastSeenAt) return false;
  return now.getTime() - new Date(lastSeenAt).getTime() < EDITOR_ONLINE_MS;
}

/** Phase 2: an edit may publish itself only when nothing was flagged and every check passed. */
export function autoPublishReady(input: { needsReview: boolean; checks: unknown }) {
  if (input.needsReview || !input.checks || typeof input.checks !== "object") return false;
  const checks = input.checks as { coversClean?: unknown; loudness?: unknown };
  if (checks.coversClean !== true || !Array.isArray(checks.loudness) || checks.loudness.length === 0) return false;
  return checks.loudness.every((row) => Boolean(row) && typeof row === "object" && (row as { ok?: unknown }).ok === true);
}

/** "just now", "12 min ago", "3 h ago", "2 days ago". */
export function lastSeenLabel(lastSeenAt: string | null, now = new Date()) {
  if (!lastSeenAt) return "never";
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(lastSeenAt).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

/** The one-line editor status; with `machine`, the active machine's name follows the state. */
export function editorStatus(worker: ShowEditWorker, now = new Date(), machine?: string): { tone: "success" | "warning" | "danger"; label: string } {
  const version = worker.version ? ` · ${worker.version}` : "";
  const name = machine ? ` · ${machine}` : "";
  if (!worker.online) return { tone: "danger", label: `Editor offline${name} · last seen ${lastSeenLabel(worker.lastSeenAt, now)}` };
  if (worker.health && !worker.health.ok) return { tone: "warning", label: `Editor needs attention${name}${version}` };
  return { tone: "success", label: `Editor online${name}${worker.busy ? " · busy" : ""}${version}` };
}

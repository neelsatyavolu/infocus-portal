import {
  busiestLabel,
  formatHours,
  kindTopWord,
  SEASON_NAMES,
  WRAPPED_MIN_SHOWN_POINTS,
  WRAPPED_SHOWN_RANK_LIMIT,
  wrappedHeadlines,
  type WrappedHeadline
} from "@/src/lib/wrapped";
import type { WrappedData } from "@/src/lib/wrapped-types";

/** Flat brand color fields (DESIGN.md §2); slides rotate through them. */
export type WrappedTheme = "ink" | "green" | "light";

type Base = { id: string; theme: WrappedTheme; kicker: string };

/** The picture above a number, drawn from the number itself (one frame per package, and so on). */
export type WrappedVisual =
  | { kind: "frames"; count: number; mark?: "rec" | "check" }
  | { kind: "film"; count: number }
  | { kind: "lines"; count: number }
  | { kind: "meters" }
  | { kind: "dots"; count: number };

export type WrappedSlide =
  | (Base & { kind: "intro"; title: string; line: string })
  | (Base & {
      kind: "stat";
      /** Counts up when it is a number. */
      value: number | string;
      decimals?: number;
      unit: string;
      line?: string;
      foot?: string;
      list?: { label: string; value: string }[];
      visual?: WrappedVisual;
    })
  | (Base & { kind: "bars"; big: string; line: string; byDay: number[]; peak: number })
  | (Base & { kind: "ranks"; items: { name: string; value: string; detail: string }[] })
  | (Base & { kind: "archetype"; name: string; line: string; reasons: string[] })
  | (Base & { kind: "summary"; name: string; archetype: string; asOf: string; headlines: WrappedHeadline[] });

type Draft = WrappedSlide extends infer S ? (S extends WrappedSlide ? Omit<S, "theme"> : never) : never;

const ROTATION: WrappedTheme[] = ["green", "light", "ink"];

function quoted(word: string | null) {
  return word ? `“${word}.”` : undefined;
}

function plural(n: number, one: string, many = `${one}s`) {
  return n === 1 ? one : many;
}

/** The slides for one member, in order. Anything that would show a zero is skipped. */
export function buildWrappedSlides(data: WrappedData): WrappedSlide[] {
  const drafts: Draft[] = [];
  const push = (slide: Draft | null | false) => {
    if (slide) drafts.push(slide);
  };
  const { packages, uploads, feedbackReceived: fb, notesGiven: notes, shows, livestreams: ls, busiest, exec } = data;

  push({
    id: "intro",
    kind: "intro",
    kicker: "INFOCUS WRAPPED",
    title: data.semesterLabel,
    line: `${data.rangeLabel}. Every package, every show, every late night. Here's yours, ${data.firstName}.`
  });

  const ownPackages: Draft | false = packages.count > 0 && {
    id: "packages",
    kind: "stat",
    kicker: data.track === "reporter" ? "YOUR PACKAGES" : "YOUR OWN PACKAGES",
    value: packages.count,
    visual: { kind: "frames", count: packages.count },
    unit: packages.aired > 0 ? `${plural(packages.count, "package")}, ${packages.aired} aired` : plural(packages.count, "package"),
    list: packages.items.slice(0, 4).map((p) => ({ label: `Cycle ${p.cycle}`, value: p.topic }))
  };

  if (data.track === "exec" && exec) {
    push(
      exec.members > 0 && {
        id: "class",
        kind: "stat",
        kicker: "YOUR CLASS",
        value: exec.members,
        visual: { kind: "dots", count: exec.members },
        unit: "members",
        list: [
          { label: "Packages made", value: String(exec.packagesMade) },
          { label: "Aired", value: String(exec.packagesAired) }
        ].filter((r) => r.value !== "0")
      }
    );
    push(
      exec.finalCutsGraded > 0 && {
        id: "graded",
        kind: "stat",
        kicker: "YOU GRADED",
        value: exec.finalCutsGraded,
        visual: { kind: "frames", count: exec.finalCutsGraded, mark: "check" },
        unit: plural(exec.finalCutsGraded, "Final Cut"),
        line: exec.potcCrowned > 0 ? `And crowned ${exec.potcCrowned} ${plural(exec.potcCrowned, "Package")} of the Cycle.` : undefined
      }
    );
    push(
      exec.showsPublished > 0 && {
        id: "published",
        kind: "stat",
        kicker: "ON AIR",
        value: exec.showsPublished,
        visual: { kind: "frames", count: exec.showsPublished, mark: "rec" },
        unit: `${plural(exec.showsPublished, "show")} published`,
        line: "From the Publishing Queue to YouTube."
      }
    );
  }

  if (data.track === "producer") {
    push(
      notes.stagesReviewed > 0 && {
        id: "groups",
        kind: "stat",
        kicker: "YOUR GROUPS",
        value: notes.stagesReviewed,
        visual: { kind: "frames", count: notes.stagesReviewed, mark: "check" },
        unit: `${plural(notes.stagesReviewed, "stage")} reviewed`,
        line: notes.groups > 0 ? `Across ${notes.groups} ${plural(notes.groups, "group")}. Pitch to Final Cut.` : undefined
      }
    );
  }

  if (data.track !== "reporter") {
    push(
      notes.count > 0 && {
        id: "notes",
        kind: "stat",
        kicker: "NOTES YOU LEFT",
        value: notes.count,
        visual: { kind: "lines", count: notes.count },
        unit: plural(notes.count, "note"),
        line: kindTopWord(notes.topWord) ? `Your word: ${quoted(kindTopWord(notes.topWord))}` : undefined,
        foot: notes.fastestApprovalMinutes !== null ? `Fastest approval: ${notes.fastestApprovalMinutes} min` : undefined
      }
    );
  }

  push(ownPackages);

  if (data.track !== "exec") {
    push(
      uploads.count > 0 && {
        id: "grind",
        kind: "stat",
        kicker: "THE GRIND",
        value: uploads.count,
        visual: { kind: "film", count: uploads.count },
        unit: plural(uploads.count, "upload"),
        line:
          uploads.mostVersions && uploads.mostVersions.versions > 1
            ? `“${uploads.mostVersions.title}” went through ${uploads.mostVersions.versions} versions.`
            : undefined
      }
    );
    push(
      fb.count > 0 && {
        id: "feedback",
        kind: "stat",
        kicker: "FEEDBACK",
        value: fb.count,
        visual: { kind: "lines", count: fb.count },
        unit: `${plural(fb.count, "note")} on your work`,
        line: kindTopWord(fb.topWord) ? `The word that came up most: ${quoted(kindTopWord(fb.topWord))}` : undefined,
        foot: fb.mentions > 0 ? `@-mentioned ${fb.mentions} ${plural(fb.mentions, "time")}` : undefined
      }
    );
  }

  push(
    shows.crewed > 0 && {
      id: "shows",
      kind: "stat",
      kicker: "ON AIR",
      value: shows.crewed,
      visual: { kind: "frames", count: shows.crewed, mark: "rec" },
      unit: `${plural(shows.crewed, "show")} crewed`,
      list: [
        shows.topRole ? { label: "Top role", value: shows.topRole } : null,
        shows.anchored > 0 ? { label: "Anchored", value: `${shows.anchored} ${plural(shows.anchored, "show")}` } : null
      ].filter((r): r is { label: string; value: string } => r !== null)
    }
  );

  if (ls.isManager && ls.managed > 0) {
    push({ id: "livestreams", kind: "stat", kicker: "LIVESTREAMS", value: ls.managed, visual: { kind: "meters" }, unit: `${plural(ls.managed, "livestream")} run`, line: "You ran the board. Everyone else just showed up." });
  } else if (ls.hours > 0) {
    push({
      id: "livestreams",
      kind: "stat",
      kicker: "LIVESTREAMS",
      value: Number(formatHours(ls.hours)),
      visual: { kind: "meters" },
      decimals: Number.isInteger(Number(formatHours(ls.hours))) ? 0 : 1,
      unit: plural(ls.hours, "hour"),
      line: "Behind the camera, live, for the whole school."
    });
  }

  push(
    busiest !== null && {
      id: "busiest",
      kind: "bars",
      kicker: "YOUR BUSIEST HOUR",
      big: busiestLabel(busiest.day, busiest.hour),
      line: "When you got the most done in the Portal.",
      byDay: busiest.byDay,
      peak: busiest.day
    }
  );

  // Top-five places show as a rank; everyone else sees their points, never a low place.
  const played = data.holidays.filter(
    (h) => (h.rank !== null && h.rank <= WRAPPED_SHOWN_RANK_LIMIT) || h.points >= WRAPPED_MIN_SHOWN_POINTS
  );
  push(
    played.length > 0 && {
      id: "holidays",
      kind: "ranks",
      kicker: "HOLIDAY LEADERBOARDS",
      items: played.map((h) => {
        const top = h.rank !== null && h.rank <= WRAPPED_SHOWN_RANK_LIMIT;
        const detail = h.live ? `${h.detail}, still going` : h.detail;
        return top
          ? { name: SEASON_NAMES[h.season], value: `#${h.rank}`, detail: `${detail} · of ${h.players}` }
          : { name: SEASON_NAMES[h.season], value: String(h.points), detail: `points · ${detail}` };
      })
    }
  );

  push(
    data.packageOfCycle !== null && {
      id: "potc",
      kind: "stat",
      kicker: "PACKAGE OF THE CYCLE",
      value: `Cycle ${data.packageOfCycle.cycle}`,
      unit: data.packageOfCycle.topic,
      line: "The class voted. You won."
    }
  );

  push({ id: "archetype", kind: "archetype", kicker: "YOUR TYPE", name: data.archetype.name, line: data.archetype.line, reasons: data.archetype.reasons });
  push({
    id: "summary",
    kind: "summary",
    kicker: `${data.semesterLabel.toUpperCase()} WRAPPED`,
    name: data.firstName,
 archetype: data.archetype.name,
    asOf: data.asOfLabel,
    headlines: wrappedHeadlines(data.track, data)
  });

  // Intro on Ink; then rotate so neighbours never share a color.
  return drafts.map((d, i) => ({ ...d, theme: i === 0 ? "ink" : ROTATION[(i - 1) % ROTATION.length]! }) as WrappedSlide);
}

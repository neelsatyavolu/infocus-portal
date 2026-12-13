import { describe, expect, it } from "vitest";
import { QUEUE_NO_ROOM_TO_SHIFT_MESSAGE, planDropOnPackage, type ReorderRow } from "@/src/lib/publishing-queue-reorder";

const shows = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"].map((date) => ({
  date,
  special: false
}));

function row(id: string, date: string | null, queuedAt = "2026-11-01T00:00:00.000Z"): ReorderRow {
  return { id, queuedForShowDate: date, queuedForAirAt: queuedAt };
}

describe("planDropOnPackage", () => {
  const rows = [row("a", "2026-12-01"), row("b", "2026-12-02"), row("c", "2026-12-03"), row("d", "2026-12-04")];

  it("drags a lower package up: it takes the target's show and the ones between shift down", () => {
    expect(planDropOnPackage({ rows, shows, draggedId: "d", targetId: "a" })).toEqual({
      ok: true,
      moves: [
        { rowId: "d", showDate: "2026-12-01" },
        { rowId: "a", showDate: "2026-12-02" },
        { rowId: "b", showDate: "2026-12-03" },
        { rowId: "c", showDate: "2026-12-04" }
      ]
    });
  });

  it("drags a package down: it takes the target's show and the ones between shift up", () => {
    expect(planDropOnPackage({ rows, shows, draggedId: "a", targetId: "c" })).toEqual({
      ok: true,
      moves: [
        { rowId: "b", showDate: "2026-12-01" },
        { rowId: "c", showDate: "2026-12-02" },
        { rowId: "a", showDate: "2026-12-03" }
      ]
    });
  });

  it("leaves packages outside the range alone and keeps gaps", () => {
    const gappy = [row("a", "2026-12-01"), row("b", "2026-12-03"), row("c", "2026-12-05")];
    expect(planDropOnPackage({ rows: gappy, shows, draggedId: "c", targetId: "b" })).toEqual({
      ok: true,
      moves: [
        { rowId: "c", showDate: "2026-12-03" },
        { rowId: "b", showDate: "2026-12-05" }
      ]
    });
  });

  it("keeps a two-package show at two", () => {
    const stacked = [row("a", "2026-12-01"), row("b1", "2026-12-02", "2026-11-02T00:00:00.000Z"), row("b2", "2026-12-02"), row("c", "2026-12-03")];
    const plan = planDropOnPackage({ rows: stacked, shows, draggedId: "c", targetId: "a" });
    expect(plan).toEqual({
      ok: true,
      moves: [
        { rowId: "c", showDate: "2026-12-01" },
        { rowId: "a", showDate: "2026-12-02" },
        { rowId: "b2", showDate: "2026-12-03" }
      ]
    });
  });

  it("shifts down into the first empty show when the package had no show", () => {
    const withGap = [row("a", "2026-12-01"), row("b", "2026-12-02"), row("c", "2026-12-04"), row("x", null)];
    expect(planDropOnPackage({ rows: withGap, shows, draggedId: "x", targetId: "a" })).toEqual({
      ok: true,
      moves: [
        { rowId: "x", showDate: "2026-12-01" },
        { rowId: "a", showDate: "2026-12-02" },
        { rowId: "b", showDate: "2026-12-03" }
      ]
    });
  });

  it("never borrows a special show, and says so when no empty show is left", () => {
    const full = shows.map((show, index) => row(`r${index}`, show.date));
    const special = [...shows.slice(0, 4), { date: "2026-12-06", special: true }];
    expect(planDropOnPackage({ rows: [...full.slice(0, 4), row("x", null)], shows: special, draggedId: "x", targetId: "r0" })).toEqual({
      ok: false,
      error: QUEUE_NO_ROOM_TO_SHIFT_MESSAGE
    });
  });

  it("does nothing when dropped on itself, and refuses a target that left the queue", () => {
    expect(planDropOnPackage({ rows, shows, draggedId: "a", targetId: "a" })).toEqual({ ok: true, moves: [] });
    expect(planDropOnPackage({ rows, shows, draggedId: "a", targetId: "gone" }).ok).toBe(false);
  });
});

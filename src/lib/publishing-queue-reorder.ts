/**
 * Dropping a package onto another package in the Publishing Queue: the dragged package takes the
 * target's place and the packages between them shift one slot (down when dragging up, up when
 * dragging down). Each slot is one package on one show, so every show keeps its count.
 *
 * A package with no upcoming show yet has no slot to give back, so it borrows the first empty,
 * non-special show after the target: the packages from the target up to that show shift down
 * into it, and everything after it stays put.
 */

export type ReorderRow = {
  id: string;
  queuedForShowDate: string | null;
  /** ISO time; within one show the newest comes first, as the page lists them. */
  queuedForAirAt: string | null;
};

export type ReorderShow = {
  date: string;
  /** Special and held shows take packages only by hand; the shift never borrows one. */
  special: boolean;
};

export type QueueMove = { rowId: string; showDate: string };

export type ReorderPlan = { ok: true; moves: QueueMove[] } | { ok: false; error: string };

export const QUEUE_NO_ROOM_TO_SHIFT_MESSAGE = "There's no empty show after that one to shift the packages into.";

function inShowOrder(left: ReorderRow, right: ReorderRow) {
  const byDate = (left.queuedForShowDate ?? "").localeCompare(right.queuedForShowDate ?? "");
  if (byDate !== 0) return byDate;
  const byQueued = (right.queuedForAirAt ?? "").localeCompare(left.queuedForAirAt ?? "");
  return byQueued !== 0 ? byQueued : left.id.localeCompare(right.id);
}

export function planDropOnPackage(input: {
  rows: ReorderRow[];
  /** Upcoming shows in date order (the ones the queue lists). */
  shows: ReorderShow[];
  draggedId: string;
  targetId: string;
}): ReorderPlan {
  const { rows, shows, draggedId, targetId } = input;
  if (draggedId === targetId) return { ok: true, moves: [] };

  const upcoming = new Set(shows.map((show) => show.date));
  const live = rows
    .filter((row) => row.queuedForShowDate !== null && upcoming.has(row.queuedForShowDate))
    .sort(inShowOrder);
  const target = live.find((row) => row.id === targetId);
  const dragged = rows.find((row) => row.id === draggedId);
  if (!target || !dragged) return { ok: false, error: "That package is no longer on this show." };

  const draggedIsLive = live.some((row) => row.id === draggedId);
  const slots = live.map((row) => row.queuedForShowDate as string);
  if (!draggedIsLive) {
    const taken = new Set(slots);
    const borrowed = shows.find(
      (show) => !show.special && show.date > (target.queuedForShowDate as string) && !taken.has(show.date)
    );
    if (!borrowed) return { ok: false, error: QUEUE_NO_ROOM_TO_SHIFT_MESSAGE };
    slots.push(borrowed.date);
    slots.sort();
  }

  // Remove the dragged package, then put it where the target was (after the target when it came
  // from above, so it takes the target's slot either way).
  const order = live.filter((row) => row.id !== draggedId);
  const targetIndex = live.findIndex((row) => row.id === targetId);
  order.splice(targetIndex, 0, dragged);

  const moves = order.flatMap((row, index) =>
    row.queuedForShowDate === slots[index] ? [] : [{ rowId: row.id, showDate: slots[index] }]
  );
  return { ok: true, moves };
}

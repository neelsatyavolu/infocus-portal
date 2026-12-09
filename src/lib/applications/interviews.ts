/**
 * Interview slots: the round's dated slots (config.interviewSlots) and who sits in each
 * (Application.interviewSlot). Pure, so the desk, the applicant page and tests agree.
 */

import { DEFAULT_EVENTS_POLICY, type EventsPolicy } from "@/src/lib/policy/events-policy";

export type InterviewSlot = { id: string; date: string; time: string };

/** One slot per counted day (events policy interviewDays), ids s1, s2, … in that order, no times. */
export function interviewSlotsFromDays(days: EventsPolicy["interviewDays"]): InterviewSlot[] {
  return days
    .flatMap(({ date, count }) => Array.from({ length: count }, () => date))
    .map((date, index) => ({ id: `s${index + 1}`, date, time: "" }));
}

/** The default interview days' slots: 14, Mar 4–16 2027, numbered in order. */
export const DEFAULT_INTERVIEW_SLOTS: InterviewSlot[] = interviewSlotsFromDays(DEFAULT_EVENTS_POLICY.interviewDays);

/** Slots in date order (stable within a day), each with its 1-based number. */
export function numberedSlots(slots: InterviewSlot[]) {
  return slots
    .map((slot, index) => ({ slot, index }))
    .sort((a, b) => a.slot.date.localeCompare(b.slot.date) || a.index - b.index)
    .map(({ slot }, index) => ({ ...slot, number: index + 1 }));
}

/** "Thu, Mar 4" from "2027-03-04" (a calendar date, no time zone shift). */
export function slotDay(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return date;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export function slotLabel(slot: { date: string; time: string; number: number }) {
  return `${slotDay(slot.date)} · Slot ${slot.number}${slot.time.trim() ? ` · ${slot.time.trim()}` : ""}`;
}

type Candidate = { id: string; slot: string | null; isMock: boolean; submittedAt: string | null };

/**
 * Keeps everyone already in a real slot and fills the rest in submission order (real applicants
 * before mocks) into the earliest free slots. Returns the full id → slot map and who didn't fit.
 */
export function autoAssignSlots(slots: InterviewSlot[], candidates: Candidate[]) {
  const ordered = numberedSlots(slots);
  const valid = new Set(ordered.map((slot) => slot.id));
  const assigned = new Map<string, string>();
  const taken = new Set<string>();
  for (const candidate of candidates) {
    if (candidate.slot && valid.has(candidate.slot) && !taken.has(candidate.slot)) {
      assigned.set(candidate.id, candidate.slot);
      taken.add(candidate.slot);
    }
  }
  const waiting = candidates
    .filter((candidate) => !assigned.has(candidate.id))
    .sort((a, b) => Number(a.isMock) - Number(b.isMock) || (a.submittedAt ?? "").localeCompare(b.submittedAt ?? ""));
  const free = ordered.filter((slot) => !taken.has(slot.id));
  const unplaced: string[] = [];
  for (const candidate of waiting) {
    const slot = free.shift();
    if (slot) assigned.set(candidate.id, slot.id);
    else unplaced.push(candidate.id);
  }
  return { assigned, unplaced };
}

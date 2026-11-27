import { describe, expect, it } from "vitest";
import { autoAssignSlots, DEFAULT_INTERVIEW_SLOTS, numberedSlots, slotLabel } from "@/src/lib/applications/interviews";

describe("interview slots", () => {
  it("has 14 default slots from Mar 4 to Mar 16", () => {
    const slots = numberedSlots(DEFAULT_INTERVIEW_SLOTS);
    expect(slots).toHaveLength(14);
    expect(slots.filter((slot) => slot.date === "2027-03-09")).toHaveLength(3);
    expect(slotLabel(slots[0]!)).toBe("Thu, Mar 4 · Slot 1");
    expect(slotLabel({ ...slots[13]!, time: "3:30 PM" })).toBe("Tue, Mar 16 · Slot 14 · 3:30 PM");
  });

  it("keeps existing slots, fills the rest by submission order with real applicants first", () => {
    const slots = DEFAULT_INTERVIEW_SLOTS.slice(0, 3);
    const { assigned, unplaced } = autoAssignSlots(slots, [
      { id: "mock", slot: null, isMock: true, submittedAt: "2027-01-01" },
      { id: "late", slot: null, isMock: false, submittedAt: "2027-02-20" },
      { id: "kept", slot: "s2", isMock: false, submittedAt: "2027-02-25" },
      { id: "early", slot: "gone", isMock: false, submittedAt: "2027-02-01" }
    ]);
    expect(Object.fromEntries(assigned)).toEqual({ kept: "s2", early: "s1", late: "s3" });
    expect(unplaced).toEqual(["mock"]);
  });
});

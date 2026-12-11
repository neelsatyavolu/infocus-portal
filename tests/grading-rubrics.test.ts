import { describe, expect, it } from "vitest";
import {
  BALANCED_PRESET,
  NAT_STORY_PRESET,
  parseStoredCriteria,
  rubricInputSchema,
  rubricQuality,
  rubricTotal
} from "@/src/lib/grading-rubrics";

describe("rubric presets", () => {
  it("each add up to the 25 quality points", () => {
    expect(rubricTotal(BALANCED_PRESET.criteria)).toBe(25);
    expect(rubricTotal(NAT_STORY_PRESET.criteria)).toBe(25);
  });

  it("NAT sound / story weights storytelling and NAT sound above the balanced rubric", () => {
    const points = (rubric: typeof BALANCED_PRESET, ids: string[]) =>
      rubric.criteria.filter((criterion) => ids.includes(criterion.id)).reduce((sum, c) => sum + c.maxPoints, 0);
    expect(points(NAT_STORY_PRESET, ["storytelling", "nat"])).toBeGreaterThan(
      points(BALANCED_PRESET, ["story", "audio"])
    );
  });

  it("pass the input schema", () => {
    expect(rubricInputSchema.safeParse(BALANCED_PRESET).success).toBe(true);
    expect(rubricInputSchema.safeParse(NAT_STORY_PRESET).success).toBe(true);
  });
});

describe("rubricQuality", () => {
  const criteria = [
    { id: "a", label: "A", description: "", maxPoints: 10 },
    { id: "b", label: "B", description: "", maxPoints: 10 }
  ];

  it("is null before anything is scored", () => {
    expect(rubricQuality(criteria, {}, 25)).toBeNull();
    expect(rubricQuality(criteria, { a: null }, 25)).toBeNull();
  });

  it("scales the earned share to the quality part and rounds to the tenth", () => {
    expect(rubricQuality(criteria, { a: 10, b: 10 }, 25)).toBe(25);
    expect(rubricQuality(criteria, { a: 7, b: 6 }, 25)).toBe(16.3);
  });

  it("counts an unscored category as 0 and clamps scores to the category", () => {
    expect(rubricQuality(criteria, { a: 10 }, 25)).toBe(12.5);
    expect(rubricQuality(criteria, { a: 50, b: -3 }, 25)).toBe(12.5);
  });

  it("uses preset points as-is when they add up to the part", () => {
    const full = Object.fromEntries(BALANCED_PRESET.criteria.map((c) => [c.id, c.maxPoints]));
    expect(rubricQuality(BALANCED_PRESET.criteria, { ...full, story: 3 }, 25)).toBe(23);
  });
});

describe("rubricInputSchema", () => {
  const base = { name: "Mine", criteria: [{ id: "x", label: "Story", description: "", maxPoints: 5 }] };

  it("rejects a blank name, no categories, zero points, half-step misses and duplicate ids", () => {
    expect(rubricInputSchema.safeParse({ ...base, name: "  " }).success).toBe(false);
    expect(rubricInputSchema.safeParse({ ...base, criteria: [] }).success).toBe(false);
    expect(rubricInputSchema.safeParse({ ...base, criteria: [{ ...base.criteria[0], maxPoints: 0 }] }).success).toBe(false);
    expect(rubricInputSchema.safeParse({ ...base, criteria: [{ ...base.criteria[0], maxPoints: 2.3 }] }).success).toBe(false);
    expect(rubricInputSchema.safeParse({ ...base, criteria: [base.criteria[0], base.criteria[0]] }).success).toBe(false);
  });

  it("accepts half points", () => {
    expect(rubricInputSchema.safeParse({ ...base, criteria: [{ ...base.criteria[0], maxPoints: 2.5 }] }).success).toBe(true);
  });
});

describe("parseStoredCriteria", () => {
  it("returns null for malformed JSON", () => {
    expect(parseStoredCriteria("nope")).toBeNull();
    expect(parseStoredCriteria([{ id: "a" }])).toBeNull();
  });
});

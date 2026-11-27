import { describe, expect, it } from "vitest";
import { christmasSlackPostKind, christmasSlackText } from "@/src/lib/christmas-slack";

describe("christmasSlackPostKind", () => {
  const at = (iso: string) => christmasSlackPostKind(new Date(iso));

  it("posts standings from the season's start until the board goes dark", () => {
    expect(at("2026-11-28T12:00:00-08:00")).toBeNull();
    expect(at("2026-11-29T12:00:00-08:00")).toBe("standings");
    expect(at("2026-12-11T21:00:00-08:00")).toBe("standings");
    expect(at("2026-12-11T23:00:00-08:00")).toBeNull();
  });

  it("posts the winner at the reveal, within an hour", () => {
    expect(at("2026-12-12T07:59:00-08:00")).toBeNull();
    expect(at("2026-12-12T08:00:00-08:00")).toBe("final");
    expect(at("2026-12-12T09:00:00-08:00")).toBe("final");
    expect(at("2026-12-12T09:01:00-08:00")).toBeNull();
    expect(at("2027-12-05T12:00:00-08:00")).toBeNull();
  });

  it("links the board", () => {
    expect(christmasSlackText({ kind: "final", boardUrl: "https://portal.example.edu/christmas" })).toBe(
      "*Christmas leaderboard: the winner*\n<https://portal.example.edu/christmas|See the whole board>"
    );
  });
});

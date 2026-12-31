import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/public/seasons/route";
import { isChristmasSeason } from "@/src/lib/christmas";
import { isHalloweenSeason } from "@/src/lib/halloween";
import { isInWindow, localMonthDay } from "@/src/lib/season-window";
import { activeSeason, SEASONS_PAYLOAD } from "@/src/lib/seasons";
import { isThanksgivingSeason } from "@/src/lib/thanksgiving";

const window = (id: string) => SEASONS_PAYLOAD.seasons.find((season) => season.id === id)!;

describe("season windows", () => {
  it("lists the three seasons as inclusive MM-DD bounds", () => {
    expect(SEASONS_PAYLOAD).toEqual({
      seasons: [
        { id: "halloween", start: "10-15", end: "10-31" },
        { id: "thanksgiving", start: "11-01", end: "11-30" },
        { id: "christmas", start: "11-28", end: "12-27" }
      ],
      priority: ["christmas", "thanksgiving", "halloween"]
    });
  });

  it("matches the web's own season checks on every day of the year", () => {
    const checks = { halloween: isHalloweenSeason, thanksgiving: isThanksgivingSeason, christmas: isChristmasSeason };
    for (let day = new Date(2028, 0, 1); day.getFullYear() === 2028; day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)) {
      for (const [id, check] of Object.entries(checks)) {
        expect(isInWindow(window(id), localMonthDay(day)), `${id} on ${day.toDateString()}`).toBe(check(day));
      }
    }
  });

  it("lets the first season in priority win where windows overlap", () => {
    expect(activeSeason(SEASONS_PAYLOAD, new Date(2026, 10, 27))).toBe("thanksgiving");
    expect(activeSeason(SEASONS_PAYLOAD, new Date(2026, 10, 28))).toBe("christmas");
    expect(activeSeason(SEASONS_PAYLOAD, new Date(2026, 10, 30))).toBe("christmas");
    expect(activeSeason(SEASONS_PAYLOAD, new Date(2026, 11, 27))).toBe("christmas");
    expect(activeSeason(SEASONS_PAYLOAD, new Date(2026, 11, 28))).toBeNull();
    expect(activeSeason(SEASONS_PAYLOAD, new Date(2026, 9, 15))).toBe("halloween");
    expect(activeSeason(SEASONS_PAYLOAD, new Date(2026, 9, 14))).toBeNull();
    expect(activeSeason(SEASONS_PAYLOAD, new Date(2027, 0, 1))).toBeNull();
  });
});

describe("GET /api/public/seasons", () => {
  it("answers the payload in the data envelope, cacheable for five minutes", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=300");
    expect(await response.json()).toEqual({ data: SEASONS_PAYLOAD });
  });
});

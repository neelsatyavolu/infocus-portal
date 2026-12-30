import { describe, expect, it } from "vitest";
import { pagesToWarm, savesData, WARM_FOR_MS } from "@/components/shell/use-warm-pages";

describe("pages fetched ahead of a click", () => {
  const tabs = ["/dashboard", "/groups", "/show-roles?date=2027-01-06", "https://meet.example.edu/"];

  it("takes the tabs in order, without the open page or other sites", () => {
    expect(pagesToWarm(tabs, "/dashboard", new Map(), 1_000)).toEqual(["/groups", "/show-roles?date=2027-01-06"]);
    expect(pagesToWarm(tabs, "/show-roles", new Map(), 1_000)).toEqual(["/dashboard", "/groups"]);
  });

  it("skips a page still held from last time and takes it again once that runs out", () => {
    const warmedAt = new Map([["/groups", 1_000]]);
    expect(pagesToWarm(["/groups"], "/dashboard", warmedAt, 1_000 + WARM_FOR_MS - 1)).toEqual([]);
    expect(pagesToWarm(["/groups"], "/dashboard", warmedAt, 1_000 + WARM_FOR_MS)).toEqual(["/groups"]);
  });

  it("stays off when the person saves data or the connection is slow", () => {
    expect(savesData(undefined)).toBe(false);
    expect(savesData({ effectiveType: "4g" })).toBe(false);
    expect(savesData({ saveData: true, effectiveType: "4g" })).toBe(true);
    expect(savesData({ effectiveType: "2g" })).toBe(true);
  });
});

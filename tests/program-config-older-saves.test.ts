import { describe, expect, it } from "vitest";
import { parseProgramConfig } from "@/src/lib/program-config";

describe("a config saved before newer settings existed", () => {
  it("keeps what was saved and fills in the rest", () => {
    const schoolYears = parseProgramConfig({}).schoolYears.slice(0, 1);
    const parsed = parseProgramConfig({ schoolYears, ideasPaused: true });
    expect(parsed.schoolYears).toEqual(schoolYears);
    expect(parsed.ideasPaused).toBe(true);
    expect(parsed.showRoles).toEqual(parseProgramConfig({}).showRoles);
  });
});

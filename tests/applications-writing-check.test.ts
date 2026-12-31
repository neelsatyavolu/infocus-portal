import path from "node:path";
import { pathToFileURL } from "node:url";
import { createBinaryModuleFromUrl, LocalLinter } from "harper.js";
import { describe, expect, it } from "vitest";
import { toIssues } from "@/src/lib/applications/writing-check";

const wasm = path.join(process.cwd(), "node_modules/harper.js/dist/harper_wasm_slim_bg.wasm");
const linter = new LocalLinter({ binary: createBinaryModuleFromUrl(pathToFileURL(wasm).href, "slim") });
const check = async (text: string) => toIssues(linter, text, await linter.lint(text, { language: "plaintext" }));

describe("writing check", () => {
  it("finds spelling and grammar mistakes and fixes them in place, emoji included", async () => {
    const text = "😀 I beleive the producers should of helped.";
    const issues = await check(text);
    expect(issues.map((issue) => issue.text)).toEqual(expect.arrayContaining(["beleive", "should of"]));
    const spelling = issues.find((issue) => issue.text === "beleive")!;
    expect(spelling.fixes[0]!.label).toBe("believe");
    expect(spelling.fixes.length).toBeLessThanOrEqual(3);
    expect(await spelling.fixes[0]!.apply()).toBe("😀 I believe the producers should of helped.");
  });

  it("is quiet on correct writing", async () => {
    expect(await check("I want to help new reporters find their first story.")).toEqual([]);
  });
});

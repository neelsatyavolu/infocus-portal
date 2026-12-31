import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FOLD_MS, SPRING, SPRING_MS } from "@/components/kit/motion";

const root = path.resolve(__dirname, "..");
const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
const token = (name: string) => css.match(new RegExp(`${name}: ([^;]+);`))?.[1];

function sources(dir: string): string[] {
  return readdirSync(path.join(root, dir), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(tsx|jsx)$/.test(file))
    .map((file) => path.join(dir, file));
}

describe("motion rules (DESIGN.md, Motion in software)", () => {
  it("scripts and CSS share one spring and one set of times", () => {
    expect(token("--spring")).toBe(SPRING);
    expect(token("--ease-spring")).toBe(SPRING);
    expect(token("--dur-spring")).toBe(`${SPRING_MS}ms`);
    expect(token("--dur-fold")).toBe(`${FOLD_MS}ms`);
  });

  it("entrances start close and are solid within the first third", () => {
    for (const name of ["rise-in", "pop-in", "dialog-in"]) {
      const frames = css.match(new RegExp(`@keyframes ${name} \\{(.+)\\}`))?.[1] ?? "";
      expect(frames).toContain("35% { opacity: 1; }");
      for (const [, px] of frames.matchAll(/(\d+)px/g)) expect(Number(px)).toBeLessThanOrEqual(16);
      for (const [, scale] of frames.matchAll(/scale(?:\(|: )([\d.]+)/g)) expect(Number(scale)).toBeGreaterThanOrEqual(0.95);
    }
  });

  it("never transitions everything, shadows or a bar's width", () => {
    const offenders = ["app", "components", "src"].flatMap(sources).filter((file) =>
      /transition-all|transition-\[width\]|transition-\[[^\]]*box-shadow/.test(readFileSync(path.join(root, file), "utf8"))
    );
    expect(offenders).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { cycleFolderAction, showItemDateKey } from "@/src/lib/semester-reset";

describe("showItemDateKey", () => {
  it("reads the show date from switcher and edited-show names", () => {
    expect(showItemDateKey("InFocus Show 10-28-2026 Center.mov", "2026-10-27T09:36:00Z")).toBe("2026-10-28");
    expect(showItemDateKey("InFocus Show 9-4-2026.mov", "2026-09-03T00:00:00Z")).toBe("2026-09-04");
    expect(showItemDateKey("2026-10-23", "2026-10-22T01:11:00Z")).toBe("2026-10-23");
  });

  it("falls back to the day the item last changed", () => {
    expect(showItemDateKey("oct 16 recording.mov", "2026-10-16T03:13:00Z")).toBe("2026-10-16");
    expect(showItemDateKey("odd.mov", "not a date")).toBeNull();
  });
});

describe("cycleFolderAction", () => {
  const keep = new Set(["Package Storage/Cycle 1/Airport Day/Final Cut"]);

  it("keeps a kept Final Cut folder and opens the folders on the way to it", () => {
    expect(cycleFolderAction("Package Storage/Cycle 1/Airport Day/Final Cut", keep)).toBe("keep");
    expect(cycleFolderAction("Package Storage/Cycle 1/Airport Day", keep)).toBe("open");
  });

  it("recycles everything else whole, including look-alike names", () => {
    expect(cycleFolderAction("Package Storage/Cycle 1/Airport Day/A-roll B-roll-A-roll", keep)).toBe("recycle");
    expect(cycleFolderAction("Package Storage/Cycle 1/Airport", keep)).toBe("recycle");
    expect(cycleFolderAction("Package Storage/Cycle 1/Mosque Package", keep)).toBe("recycle");
  });
});

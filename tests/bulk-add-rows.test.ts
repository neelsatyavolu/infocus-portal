import { describe, expect, it } from "vitest";
import { resolveBulkRows, rowStatus } from "@/app/(app)/admin/bulk-add-rows";

const directory = {
  "Abby Example": [{ name: "Abby Example", email: "abby@example.edu", photoUrl: null }],
  Otto: [
    { name: "Otto Sample", email: "otto.s@example.edu", photoUrl: null },
    { name: "Otto Test", email: "otto.t@example.edu", photoUrl: null }
  ],
  "sage@example.edu": [{ name: "Sage Test", email: "sage@example.edu", photoUrl: null }]
} as const;

const search = async (query: string) => [...(directory[query as keyof typeof directory] ?? [])];

describe("resolveBulkRows", () => {
  it("fills one match, offers several, and marks unknown names missing, in pasted order", async () => {
    const rows = await resolveBulkRows(
      [
        { name: "Abby Example", email: null },
        { name: "Otto", email: null },
        { name: "Nobody Here", email: null },
        { name: null, email: "sage@example.edu" },
        { name: "River", email: "river@example.edu" }
      ],
      search
    );
    expect(rows.map((row) => [row.name, row.email, row.status, row.options.length])).toEqual([
      ["Abby Example", "abby@example.edu", "ready", 0],
      ["Otto", "", "pick", 2],
      ["Nobody Here", "", "missing", 0],
      ["Sage Test", "sage@example.edu", "ready", 0],
      ["River", "river@example.edu", "ready", 0]
    ]);
  });

  it("keeps pasted emails and leaves names missing without a directory", async () => {
    const rows = await resolveBulkRows([{ name: "Jun", email: null }, { name: null, email: "jun@example.edu" }], null);
    expect(rows.map((row) => row.status)).toEqual(["missing", "ready"]);
  });

  it("treats a failed lookup as missing instead of failing the list", async () => {
    const rows = await resolveBulkRows([{ name: "Abby", email: null }], async () => {
      throw new Error("down");
    });
    expect(rows[0]?.status).toBe("missing");
  });
});

describe("rowStatus", () => {
  it("is ready once an email is typed or picked", () => {
    expect(rowStatus({ email: "a@example.edu", options: [] })).toBe("ready");
    expect(rowStatus({ email: "", options: [] })).toBe("missing");
    expect(rowStatus({ email: "nope", options: [{ name: null, email: "x@example.edu", photoUrl: null }, { name: null, email: "y@example.edu", photoUrl: null }] })).toBe("pick");
  });
});

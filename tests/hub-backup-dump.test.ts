import { describe, expect, it, vi } from "vitest";

const queries: string[] = [];

vi.mock("@/src/lib/prisma", () => ({ prisma: {} }));
vi.mock("pg", () => {
  class Client {
    async connect() {}
    async end() {}
    async query(text: string) {
      queries.push(text);
      if (text.includes("information_schema.tables")) {
        return { rows: [{ table_name: "Alpha" }, { table_name: "Beta" }, { table_name: "_prisma_migrations" }] };
      }
      if (text.includes("information_schema.columns")) {
        return {
          rows: [
            { table_name: "Alpha", column_name: "id", data_type: "text" },
            { table_name: "Alpha", column_name: "name", data_type: "text" },
            { table_name: "Beta", column_name: "id", data_type: "text" },
            { table_name: "Beta", column_name: "photoBase64", data_type: "text" }
          ]
        };
      }
      if (text.startsWith("FETCH")) {
        const cursorTable = queries.filter((q) => q.startsWith("DECLARE")).at(-1) ?? "";
        const alreadyFetched = queries.slice(queries.lastIndexOf(cursorTable)).filter((q) => q.startsWith("FETCH")).length;
        if (alreadyFetched > 1) return { rows: [] };
        return cursorTable.includes('"Alpha"')
          ? { rows: [{ id: "a1", name: "Abby" }] }
          : { rows: [{ id: "b1", photoBase64: "xyz" }] };
      }
      return { rows: [] };
    }
  }
  return { Client };
});

import { collectPublicTableDump } from "@/src/server/hub-backup";

describe("collectPublicTableDump", () => {
  it("looks up every table's columns in one query and dumps each table", async () => {
    queries.length = 0;
    let out = "";
    await collectPublicTableDump("postgres://user:pass@localhost/db", async (text) => {
      out += text;
    });

    expect(queries.filter((q) => q.includes("information_schema.columns"))).toHaveLength(1);
    expect(out).toContain('COPY "Alpha" ("id", "name")');
    expect(out).toContain("a1,Abby");
    expect(out).toContain('COPY "Beta" ("id", "photoBase64")');
    expect(out).toContain("b1,xyz");
    expect(out).not.toContain("_prisma_migrations");
    expect(queries).toContain("FETCH 1 FROM hub_backup_rows");
    expect(queries).toContain("FETCH 200 FROM hub_backup_rows");
    // Floats cast to text keep every digit only with extra_float_digits above 0.
    expect(queries).toContain("SET LOCAL extra_float_digits = 3");
    // Postgres renders each value as text, the form COPY reads back (arrays as {a,b}, not JSON).
    expect(queries).toContain(
      'DECLARE hub_backup_rows NO SCROLL CURSOR FOR SELECT "id"::text AS "id", "name"::text AS "name" FROM "Alpha"'
    );
  });
});

import { describe, expect, it } from "vitest";
import { parseBulkPeople } from "@/src/lib/bulk-people";

describe("parseBulkPeople", () => {
  it("reads names, emails and both together in the usual shapes", () => {
    expect(
      parseBulkPeople(
        [
          "Abby Example <abby@example.edu>",
          "Otto Sample, otto@example.edu",
          "Sage Test\tsage@example.edu",
          "river@example.edu",
          "Jun Placeholder"
        ].join("\n")
      )
    ).toEqual([
      { name: "Abby Example", email: "abby@example.edu" },
      { name: "Otto Sample", email: "otto@example.edu" },
      { name: "Sage Test", email: "sage@example.edu" },
      { name: null, email: "river@example.edu" },
      { name: "Jun Placeholder", email: null }
    ]);
  });

  it("splits a line of several emails and lowercases them", () => {
    expect(parseBulkPeople("A@Example.edu, b@example.edu; c@example.edu")).toEqual([
      { name: null, email: "a@example.edu" },
      { name: null, email: "b@example.edu" },
      { name: null, email: "c@example.edu" }
    ]);
  });

  it("skips blank lines, a spreadsheet header and repeated emails", () => {
    expect(parseBulkPeople("Name\tEmail\n\n  \nAbby <abby@example.edu>\nabby@example.edu\n")).toEqual([
      { name: "Abby", email: "abby@example.edu" }
    ]);
  });

  it("keeps the same name twice only once", () => {
    expect(parseBulkPeople("Otto Sample\notto sample")).toEqual([{ name: "Otto Sample", email: null }]);
  });
});

import { describe, expect, it } from "vitest";
import { buildGradeExportCsv, type GradeExport, type GradeExportStudent } from "@/src/lib/grade-export";
import { buildGradeExportHtml } from "@/src/lib/grade-export-html";

function student(overrides: Partial<GradeExportStudent> = {}): GradeExportStudent {
  return {
    userId: "u1",
    name: "Abby",
    email: "abby@example.edu",
    percentage: 91.25,
    letter: "A",
    packages: { earned: 90, possible: 100 },
    participation: { earned: 28, possible: 30 },
    portfolio: { points: null, max: 100, feedback: "", link: null },
    livestream: { hours: 3, requiredHours: 4, points: 30, managed: null },
    cycles: [
      {
        cycleNumber: 1,
        focus: "News",
        finalCut: 45,
        checkIns: { pitching: 5, proofOfContact: 0, aRollBRoll: "EXEMPT", initialCut: null },
        checkInEarned: 5,
        checkInPossible: 10
      }
    ],
    weeks: [
      {
        weekStart: "2026-09-07",
        label: "Sep 7 – Sep 11",
        earned: 18,
        possible: 20,
        fullPossible: 30,
        graded: true,
        days: [
          { date: "2026-09-07", weekday: "Mon", kind: "HOLIDAY", label: "Holiday", points: null, maxPoints: 0, notes: "" },
          { date: "2026-09-08", weekday: "Tue", kind: "PA", label: "PA day", points: 10, maxPoints: 10, notes: "on time" },
          { date: "2026-09-09", weekday: "Wed", kind: "SHOW", label: "Show", points: 8, maxPoints: 10, notes: "" },
          { date: "2026-09-10", weekday: "Thu", kind: "SHOW", label: "Show", points: null, maxPoints: 10, notes: "" }
        ]
      }
    ],
    ...overrides
  };
}

function exportOf(students: GradeExportStudent[]): GradeExport {
  return {
    generatedAt: "2026-12-16T20:00:00.000Z",
    semesterLabel: "2026-27 S1",
    weights: { packages: 60, participation: 30, portfolio: 10 },
    finalCutPoints: 50,
    checkInPoints: 5,
    cycles: [{ cycleNumber: 1, focus: "News" }],
    students
  };
}

function parse(csv: string) {
  const [header, ...rows] = csv.split("\n");
  const cells = (line: string) => line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((cell) => cell.replace(/,$/, ""));
  return { header: cells(header!), rows: rows.map(cells) };
}

describe("buildGradeExportCsv", () => {
  it("has a column for every check-in and every class day, grouped by cycle and week", () => {
    const { header, rows } = parse(buildGradeExportCsv(exportOf([student()])));
    const row = rows[0]!;
    const value = (name: string) => row[header.indexOf(name)];

    expect(value("Cycle 1 · Final cut (/50)")).toBe("45");
    expect(value("Cycle 1 · Check-in: Pitch (/5)")).toBe("5");
    expect(value("Cycle 1 · Check-in: Brainstorm (/5)")).toBe("0");
    expect(value("Cycle 1 · Check-in: A/B-roll (/5)")).toBe("Exempt");
    expect(value("Cycle 1 · Check-in: Initial cut (/5)")).toBe("");
    expect(value("Week of 9/7 · Tue 9/8 PA (/10)")).toBe("10");
    expect(value("Week of 9/7 · Wed 9/9 (/10)")).toBe("8");
    expect(value("Week of 9/7 · Thu 9/10 (/10)")).toBe("");
    expect(value("Week of 9/7 · Total")).toBe("18/20");
    expect(value("Participation notes")).toBe("9/8: on time");
    // A no-class day gets no column.
    expect(header.some((name) => name.includes("Mon 9/7"))).toBe(false);
  });

  it("leaves the portfolio percent empty until it's graded", () => {
    const { header, rows } = parse(buildGradeExportCsv(exportOf([student()])));
    expect(rows[0]![header.indexOf("Portfolio % (10% of grade)")]).toBe("");
  });
});

describe("buildGradeExportHtml", () => {
  it("embeds the data so it can't break out of its script tag", () => {
    const html = buildGradeExportHtml(exportOf([student({ name: "</script><script>alert(1)</script>" })]));
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).not.toContain("</script><script>alert(1)");
    const json = /<script type="application\/json" id="grade-data">([\s\S]*?)<\/script>/.exec(html)?.[1];
    expect(JSON.parse(json!).students[0].name).toBe("</script><script>alert(1)</script>");
  });

  it("ships a viewer script that parses", () => {
    const html = buildGradeExportHtml(exportOf([student()]));
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";
    expect(script).toContain("function show(");
    expect(() => new Function(script)).not.toThrow();
  });

  it("works offline: no external scripts, styles or fonts", () => {
    const html = buildGradeExportHtml(exportOf([student()]));
    expect(html).not.toMatch(/<(script|link)[^>]+(src|href)=/);
  });
});

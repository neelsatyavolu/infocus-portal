import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GradesClient from "@/app/(app)/grades/grades-client";
import { RequestToolbar } from "@/app/(app)/extension-requests/request-toolbar";
import { TooltipProvider } from "@/components/ui/tooltip";

describe("Class workspace navigation", () => {
  it("preserves gradebook links and connects the selected grade tab to its panel", () => {
    const html = renderToStaticMarkup(<GradesClient initialData={null} initialTab="all" initialWeekIndex={0} />);
    expect(html).toContain('aria-label="Grade views"');
    expect(html).toMatch(/id="grades-tab-gradebook"[^>]*aria-selected="true"[^>]*aria-controls="grades-panel-gradebook"/);
    expect(html).toContain('aria-labelledby="grades-tab-gradebook"');
  });

  it("shows waiting requests first with a selected filter", () => {
    const html = renderToStaticMarkup(
      <TooltipProvider>
        <RequestToolbar
          counts={{ "needs-you": 2, pending: 3, approved: 2, denied: 0, all: 5 }}
          filter="needs-you" onFilterChange={() => {}} showKeyHint busy={false}
          howId="rules" howOpen onToggleHow={() => {}}
        />
      </TooltipProvider>
    );
    expect(html).toMatch(/aria-pressed="true"[^>]*>Needs you</);
    expect(html.indexOf(">Needs you<")).toBeLessThan(html.indexOf(">Pending<"));
    expect(html).toContain('aria-controls="rules"');
  });
});

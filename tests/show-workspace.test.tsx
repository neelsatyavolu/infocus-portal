import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShowDateStrip } from "@/app/(app)/show-roles/show-date-strip";
import { PackagesPanel } from "@/app/(app)/show-roles/show-panels";

describe("The Show workspace", () => {
  it("keeps a real link per air date and announces the active show", () => {
    const html = renderToStaticMarkup(
      <ShowDateStrip items={[
        { date: "2026-10-21", primary: "Wed, Oct 21", secondary: "No packages", active: false },
        { date: "2026-10-23", primary: "Fri, Oct 23", secondary: "1 package · Sage", active: true }
      ]} />
    );
    expect(html).toContain('href="/show-roles?date=2026-10-21"');
    expect(html).toMatch(/href="\/show-roles\?date=2026-10-23"[^>]+aria-current="page"/);
    expect(html).toContain("1 package · Sage");
  });

  it("links each assigned group to its full final cut page and distinguishes open slots", () => {
    const packages = [{
      id: "sample", groupTopic: "School garden", cycleNumber: 2, members: ["Sage"], queuedForShowDate: "2026-10-23"
    }];
    const upcoming = renderToStaticMarkup(<PackagesPanel packages={packages} showSlots />);
    expect(upcoming).toContain('href="/groups/sample/final-cut"');
    expect(upcoming).toContain('href="/publishing-queue"');
    expect(upcoming).toContain("Open slot");

    const aired = renderToStaticMarkup(<PackagesPanel packages={packages} showSlots={false} />);
    expect(aired).not.toContain("Open slot");
  });
});

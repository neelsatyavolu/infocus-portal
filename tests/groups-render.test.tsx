import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import GroupsClient, { type GroupsPayload } from "@/app/(app)/groups/groups-client";
import { TooltipProvider } from "@/components/ui/tooltip";

const query = vi.hoisted(() => new URLSearchParams());
vi.mock("next/navigation", () => ({ useSearchParams: () => query }));

function board(platformRole: GroupsPayload["platformRole"], view = "board") {
  query.set("view", view);
  const initialData: GroupsPayload = {
    platformRole,
    currentUserId: "producer",
    activeCycleNumber: 3,
    cycles: [{ cycleNumber: 3, focus: "Campus" }],
    producerCategory: null,
    canEdit: platformRole === "EXECUTIVE_PRODUCER",
    rows: [{
      id: "row-1", groupTopic: "Skatepark", groupMembers: "Sage", groupType: "SOLO",
      assignedProducerUserId: "producer", pitching: true, proofOfContact: false, aRollBRoll: false,
      initialCut: false, finalCut: false, extension: false
    }]
  };
  return renderToStaticMarkup(<TooltipProvider><GroupsClient initialData={initialData} /></TooltipProvider>);
}

describe("Groups pages", () => {
  it("links associates directly to the pending stage and hides executive tools even on a direct visit", () => {
    const html = board("ASSOCIATE_PRODUCER", "associates");
    expect(html).toContain("Your groups");
    expect(html).toContain('href="/groups/row-1/brainstorming"');
    expect(html).toContain("1 of 7 stages done, Contact pending");
    expect(html).not.toContain("Associates");
  });

  it("opens team performance as a page with a return link for executives", () => {
    expect(board("EXECUTIVE_PRODUCER")).toContain('href="/groups?view=associates"');
    const html = board("EXECUTIVE_PRODUCER", "associates");
    expect(html).toContain("Loading associate performance");
    expect(html).toContain('href="/groups"');
    expect(html).not.toContain('role="dialog"');
  });
});

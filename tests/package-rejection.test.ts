import { describe, expect, it } from "vitest";
import { groupTileStatus, groupViewerAttention } from "@/src/lib/group-tile-status";
import { isPackageWrappedUp, isPrimaryGroupForViewer } from "@/src/lib/groups-visibility";
import { mayRejectPackage, turnInReopenedFor } from "@/src/lib/package-rejection";

const pendingInitialCut = {
  pitching: true,
  proofOfContact: true,
  proofCount: 3,
  brainstormDocUrl: "https://docs.google.com/document/d/abc",
  aRollBRoll: true,
  aRollHasMedia: true,
  initialCutHasMedia: true,
  initialCutVersionNumber: 1,
  initialCutNeedsRevisions: false,
  awaitingRevisedInitialCut: false,
  approvalStage: "EXECUTIVE_REVIEW",
  finalCutHasMedia: false,
  queuedForAir: false
};

describe("rejected packages", () => {
  it("read Rejected on the Groups tile instead of a pending status", () => {
    expect(groupTileStatus(pendingInitialCut).tone).not.toBe("danger");
    expect(groupTileStatus({ ...pendingInitialCut, rejected: true })).toEqual({ label: "Rejected", tone: "danger" });
  });

  it("wait on no one", () => {
    expect(groupViewerAttention("EXECUTIVE_PRODUCER", "EXECUTIVE_REVIEW", {})).toBe("needed");
    expect(groupViewerAttention("EXECUTIVE_PRODUCER", "EXECUTIVE_REVIEW", { rejected: true })).toBeNull();
    expect(groupViewerAttention("ADVISER", "ADVISER_REVIEW", { rejected: true })).toBeNull();
  });

  it("are wrapped up and leave the primary groups, even for the assigned producer", () => {
    expect(isPackageWrappedUp({ rejected: true })).toBe(true);
    const viewer = { currentUserId: "u1", platformRole: "EXECUTIVE_PRODUCER" as const };
    expect(isPrimaryGroupForViewer({ approvalStage: "EXECUTIVE_REVIEW" }, viewer)).toBe(true);
    expect(isPrimaryGroupForViewer({ approvalStage: "EXECUTIVE_REVIEW", rejected: true }, viewer)).toBe(false);
    expect(isPrimaryGroupForViewer({ assignedProducerUserId: "u1", rejected: true }, viewer)).toBe(false);
  });

  it("can be rejected by executives, the adviser and the super admin only", () => {
    expect(mayRejectPackage("EXECUTIVE_PRODUCER")).toBe(true);
    expect(mayRejectPackage("ADVISER")).toBe(true);
    expect(mayRejectPackage("SUPER_ADMIN")).toBe(true);
    expect(mayRejectPackage("ASSOCIATE_PRODUCER")).toBe(false);
    expect(mayRejectPackage(null)).toBe(false);
  });
});

describe("turnInReopenedFor", () => {
  const now = new Date("2026-12-14T20:00:00Z");

  it("is open only until the reopen ends", () => {
    expect(turnInReopenedFor({ turnInReopenedUntil: null }, now)).toBe(false);
    expect(turnInReopenedFor({ turnInReopenedUntil: new Date("2026-12-15T20:00:00Z") }, now)).toBe(true);
    expect(turnInReopenedFor({ turnInReopenedUntil: "2026-12-14T19:59:59Z" }, now)).toBe(false);
  });

  it("never reopens a rejected package", () => {
    expect(
      turnInReopenedFor({ turnInReopenedUntil: new Date("2026-12-15T20:00:00Z"), rejectedAt: new Date() }, now)
    ).toBe(false);
  });
});

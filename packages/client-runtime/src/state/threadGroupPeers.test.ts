import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it } from "vite-plus/test";

import { v2ThreadShell } from "./orchestrationV2TestFixtures.ts";
import { presentThreadShell } from "./models.ts";
import { threadGroupPeers } from "./threadGroupPeers.ts";

const environmentId = EnvironmentId.make("environment-1");
const group = { id: "g", name: "Group" };
const NOW = "2026-06-01T12:00:00.000Z";

const member = (id: string, createdAt: string, input: object = {}) => ({
  ...presentThreadShell(environmentId, v2ThreadShell),
  id: ThreadId.make(id),
  title: id,
  createdAt,
  group,
  ...input,
});

describe("threadGroupPeers", () => {
  it("lists the parent and origin first, then each thread by where it lists", () => {
    const origin = member("origin", "2026-06-01T08:00:00.000Z");
    const parent = member("parent", "2026-06-01T09:00:00.000Z");
    const current = member("current", "2026-06-01T10:00:00.000Z", {
      lineage: { rootThreadId: parent.id, parentThreadId: parent.id, relationshipToParent: "fork" },
    });
    const settled = member("settled", "2026-06-01T09:30:00.000Z", { settledOverride: "settled" });
    const snoozed = member("snoozed", "2026-06-01T09:45:00.000Z", {
      snoozedAt: NOW,
      snoozedUntil: "2099-01-01T00:00:00.000Z",
    });
    const inbox = member("inbox", "2026-06-01T11:00:00.000Z");
    const outsider = { ...member("outsider", NOW), group: null };
    const peers = threadGroupPeers(
      [settled, snoozed, inbox, outsider, current, parent, origin],
      current,
      NOW,
    );
    expect(peers.map((peer) => [peer.thread.id, peer.place, peer.role])).toEqual([
      ["origin", "inbox", "origin"],
      ["parent", "inbox", "parent"],
      ["inbox", "inbox", null],
      ["snoozed", "snoozed", null],
      ["settled", "settled", null],
    ]);
  });
});

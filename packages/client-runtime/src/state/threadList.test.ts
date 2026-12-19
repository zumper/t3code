import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it } from "vite-plus/test";

import type { EnvironmentThreadShell } from "./models.ts";
import { partitionThreadList } from "./threadList.ts";

function shell(id: string, snoozedUntil: string | null): EnvironmentThreadShell {
  const thread: Partial<EnvironmentThreadShell> = {
    id: ThreadId.make(id),
    environmentId: EnvironmentId.make("env-a"),
    projectId: ProjectId.make("project-a"),
    title: id,
    updatedAt: "2026-04-10T00:00:00.000Z",
    archivedAt: null,
    lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: ThreadId.make(id) },
    snoozedUntil,
  };
  return thread as EnvironmentThreadShell;
}

describe("partitionThreadList", () => {
  it("orders snoozed threads by wake time, missing or invalid wakes first, ties in input order", () => {
    const partition = partitionThreadList({
      threads: [
        shell("late", "2026-04-12T09:00:00.000Z"),
        shell("tie-a", "2026-04-11T09:00:00.000Z"),
        shell("invalid", "not a date"),
        shell("early", "2026-04-10T13:00:00.000Z"),
        shell("tie-b", "2026-04-11T09:00:00.000Z"),
        shell("missing", null),
      ],
      now: "2026-04-10T12:00:00.000Z",
      overrideThread: (thread) => ({ section: "snoozed", thread }),
    });

    expect(partition.snoozedThreads.map((thread) => thread.id)).toEqual([
      "invalid",
      "missing",
      "early",
      "tie-a",
      "tie-b",
      "late",
    ]);
  });

  it("orders Working by latest activity, as each row's Working/Waiting time reads", () => {
    const working = (
      id: string,
      sentAt: string,
      run: Partial<EnvironmentThreadShell["latestRun"]>,
    ) =>
      ({
        ...shell(id, null),
        latestUserMessageAt: sentAt,
        latestUserAuthoredMessageAt: sentAt,
        latestRun: { requestedAt: sentAt, startedAt: sentAt, completedAt: null, ...run },
      }) as EnvironmentThreadShell;
    const partition = partitionThreadList({
      threads: [
        working("sent-last", "2026-04-10T11:40:00.000Z", {}),
        working("finished-last", "2026-04-10T11:00:00.000Z", {
          completedAt: "2026-04-10T11:54:00.000Z",
        }),
        working("oldest", "2026-04-10T10:00:00.000Z", {}),
      ],
      now: "2026-04-10T12:00:00.000Z",
      overrideThread: (thread) => ({ section: "working", thread }),
    });

    expect(partition.workingThreads.map((thread) => thread.id)).toEqual([
      "finished-last",
      "sent-last",
      "oldest",
    ]);
  });
});

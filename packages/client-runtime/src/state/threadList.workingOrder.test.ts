import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it } from "vite-plus/test";

import type { EnvironmentThreadShell } from "./models.ts";
import { partitionThreadList } from "./threadList.ts";

function working(
  id: string,
  sentAt: string,
  run: Partial<EnvironmentThreadShell["latestRun"]>,
): EnvironmentThreadShell {
  const thread: Partial<EnvironmentThreadShell> = {
    id: ThreadId.make(id),
    environmentId: EnvironmentId.make("env-a"),
    projectId: ProjectId.make("project-a"),
    title: id,
    updatedAt: "2026-04-10T00:00:00.000Z",
    archivedAt: null,
    lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: ThreadId.make(id) },
    snoozedUntil: null,
    snoozedAt: null,
    latestUserMessageAt: sentAt,
    latestUserAuthoredMessageAt: sentAt,
    latestRun: { requestedAt: sentAt, startedAt: sentAt, completedAt: null, ...run },
  } as Partial<EnvironmentThreadShell>;
  return thread as EnvironmentThreadShell;
}

describe("partitionThreadList Working order", () => {
  it("orders Working by latest activity, as each row's Working/Waiting time reads", () => {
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

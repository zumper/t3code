import type { EnvironmentThreadShell } from "./models.ts";
import { isThreadWorking } from "./threadInbox.ts";
import { effectiveSnoozed } from "./threadSettled.ts";

export type ThreadGroupPlace = "pinned" | "inbox" | "working" | "snoozed" | "settled";

const PLACE_ORDER: readonly ThreadGroupPlace[] = [
  "pinned",
  "inbox",
  "working",
  "snoozed",
  "settled",
];

export interface ThreadGroupPeer<T> {
  readonly thread: T;
  readonly place: ThreadGroupPlace;
  /** `parent` when the open thread forked from it; `origin` for the group's oldest thread. */
  readonly role: "parent" | "origin" | null;
}

function threadGroupPlace(thread: EnvironmentThreadShell, now: string): ThreadGroupPlace {
  if (thread.settledOverride === "settled") return "settled";
  if (effectiveSnoozed(thread, { now })) return "snoozed";
  if (isThreadWorking(thread)) return "working";
  return thread.pinnedAt != null ? "pinned" : "inbox";
}

/** The other threads in `current`'s group: its parent and the group's origin first, then by place. */
export function threadGroupPeers<T extends EnvironmentThreadShell>(
  threads: readonly T[],
  current: T,
  now: string,
): ThreadGroupPeer<T>[] {
  const groupId = current.group?.id;
  if (groupId === undefined) return [];
  const members = threads.filter(
    (thread) => thread.group?.id === groupId && thread.archivedAt === null,
  );
  const origin = members.reduce<T | undefined>(
    (oldest, thread) =>
      oldest === undefined || thread.createdAt < oldest.createdAt ? thread : oldest,
    undefined,
  );
  // Agent-launched threads record no parent; only a fork names the thread it came from.
  const parentId =
    current.forkedFrom?.type === "run"
      ? current.forkedFrom.threadId
      : current.lineage.parentThreadId;
  const peers = members
    .filter((thread) => thread.environmentId !== current.environmentId || thread.id !== current.id)
    .map((thread) => ({
      thread,
      place: threadGroupPlace(thread, now),
      role:
        thread.environmentId === current.environmentId && thread.id === parentId
          ? ("parent" as const)
          : thread === origin
            ? ("origin" as const)
            : null,
    }));
  return peers.sort(
    (a, b) =>
      Number(b.role !== null) - Number(a.role !== null) ||
      PLACE_ORDER.indexOf(a.place) - PLACE_ORDER.indexOf(b.place) ||
      a.thread.createdAt.localeCompare(b.thread.createdAt),
  );
}

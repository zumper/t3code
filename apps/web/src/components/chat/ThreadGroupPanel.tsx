import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { selectProjectGroupingSettings } from "@t3tools/client-runtime/state/project-grouping";
import {
  threadGroupPeers,
  type ThreadGroupPeer,
  type ThreadGroupPlace,
} from "@t3tools/client-runtime/state/thread-group-peers";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { snoozeWakeLabel } from "@t3tools/client-runtime/state/thread-settled";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT, useMessages, Var } from "gt-react";
import {
  AlarmClockIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  CircleDotIcon,
  InboxIcon,
  PinIcon,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import { cn } from "../../lib/utils";
import { useNowMinute } from "../../hooks/useNowMinute";
import { useClientSettings } from "../../hooks/useSettings";
import { useProjects, useVisibleThreadShells } from "../../state/entities";
import { useEnvironments } from "../../state/environments";
import { projectIconFallbacksByKeyAtom } from "../../state/projects";
import { buildThreadRouteParams } from "../../threadRoutes";
import { formatRelativeTimeLabel } from "@t3tools/client-runtime/relative-time";
import { ThreadChipHoverCard } from "../ThreadChipHoverCard";
import { ThreadHoverCardTrigger } from "../ThreadHoverCard";
import { ThreadDetailsControl } from "./ThreadDetailsControl";
import { ThreadDetailsSection } from "./ThreadDetailsSection";
import {
  THREAD_DETAILS_PANEL_CHEVRON_CLASS,
  THREAD_DETAILS_PANEL_ICON_CLASS,
} from "./threadDetailsPanelStyles";

const PLACE_ICONS: Record<ThreadGroupPlace, LucideIcon> = {
  pinned: PinIcon,
  inbox: InboxIcon,
  working: CircleDotIcon,
  snoozed: AlarmClockIcon,
  settled: CircleCheckIcon,
};

/** The other threads in this thread's group, with where each one lists and which one it came from. */
export function ThreadGroupPanel(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
}) {
  const gt = useGT();
  const m = useMessages();
  const navigate = useNavigate();
  const shells = useVisibleThreadShells();
  const projects = useProjects();
  const groupingSettings = useClientSettings(selectProjectGroupingSettings);
  const iconFallbacksByKey = useAtomValue(projectIconFallbacksByKeyAtom(groupingSettings));
  const { environments } = useEnvironments();
  const [showSettled, setShowSettled] = useState(false);
  const current = shells.find(
    (thread) => thread.environmentId === props.environmentId && thread.id === props.threadId,
  );
  const now = `${useNowMinute()}:00.000Z`;
  const peers = current ? threadGroupPeers(shells, current, now) : [];
  if (!current?.group || peers.length === 0) return null;
  // Settled threads stay folded away, except the parent and origin that place this thread.
  const folded = peers.filter((peer) => peer.place === "settled" && peer.role === null);
  const shown = showSettled ? peers : peers.filter((peer) => !folded.includes(peer));
  const placeLabel = (peer: ThreadGroupPeer<EnvironmentThreadShell>) => {
    switch (peer.place) {
      case "pinned":
        return gt({ context: "thread group member: pinned" })`Pinned`;
      case "inbox":
        return gt({ context: "thread group member: listed in the inbox" })`Inbox`;
      case "working":
        return gt({ context: "thread group member: an agent is running" })`Working`;
      case "snoozed":
        return peer.thread.snoozedUntil
          ? gt`Snoozed · ${{ wake: snoozeWakeLabel(peer.thread.snoozedUntil, { now }, m) }}`
          : gt({ context: "thread group member: snoozed" })`Snoozed`;
      case "settled":
        return gt({ context: "thread group member: settled" })`Settled`;
    }
  };
  const roleLabel = (role: ThreadGroupPeer<EnvironmentThreadShell>["role"]) =>
    role === "parent"
      ? gt({ context: "thread group member: the thread this one forked from" })`parent`
      : role === "origin"
        ? gt({ context: "thread group member: the group's first thread" })`origin`
        : null;
  const roleDetail = (role: ThreadGroupPeer<EnvironmentThreadShell>["role"]) =>
    role === "parent"
      ? gt`This thread was forked from it`
      : role === "origin"
        ? gt`The group's first thread`
        : null;

  return (
    <ThreadDetailsSection
      headingId="thread-details-group-heading"
      title={gt`${{ name: current.group.name }} · ${{ count: peers.length + 1 }}`}
      data-thread-group-panel
    >
      <ul
        aria-label={gt`Threads in this group`}
        className="m-0 max-h-[13.5rem] list-none overflow-y-auto p-0"
      >
        {shown.map((peer) => {
          const { thread } = peer;
          const Icon = PLACE_ICONS[peer.place];
          const role = roleLabel(peer.role);
          const project =
            projects.find(
              (entry) =>
                entry.environmentId === thread.environmentId && entry.id === thread.projectId,
            ) ?? null;
          const environment =
            environments.find((entry) => entry.environmentId === thread.environmentId)?.label ??
            null;
          const elsewhere = thread.environmentId !== current.environmentId ? environment : null;
          const detail = [placeLabel(peer), project?.title, elsewhere].filter(Boolean).join(" · ");
          return (
            <li key={`${thread.environmentId}:${thread.id}`}>
              <ThreadHoverCardTrigger
                side="left"
                card={
                  <ThreadChipHoverCard
                    threadRef={scopeThreadRef(thread.environmentId, thread.id)}
                    title={thread.title}
                    project={project}
                    iconFallbacks={
                      (project &&
                        iconFallbacksByKey.get(`${project.environmentId}:${project.id}`)) ??
                      []
                    }
                    unreadable={false}
                    details={
                      <>
                        <div className="flex min-w-0 items-center gap-2 text-foreground/75">
                          <Icon aria-hidden className="size-3 shrink-0" />
                          <span className="min-w-0 truncate">
                            {[placeLabel(peer), roleDetail(peer.role)].filter(Boolean).join(" · ")}
                          </span>
                        </div>
                        {environment ? <div className="min-w-0 truncate">{environment}</div> : null}
                      </>
                    }
                  />
                }
                render={
                  <ThreadDetailsControl
                    size="sm"
                    variant="ghost"
                    part="row"
                    multiline
                    className="w-full items-start"
                    onClick={() =>
                      void navigate({
                        to: "/$environmentId/$threadId",
                        params: buildThreadRouteParams(
                          scopeThreadRef(thread.environmentId, thread.id),
                        ),
                      })
                    }
                  />
                }
              >
                <Icon aria-hidden className={cn(THREAD_DETAILS_PANEL_ICON_CLASS, "mt-px")} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-sm font-medium leading-4",
                        peer.place === "settled" ? "text-muted-foreground" : "text-foreground/85",
                      )}
                    >
                      {thread.title}
                    </span>
                    {role ? (
                      <span className="shrink-0 rounded-sm bg-muted px-1 text-2xs text-muted-foreground">
                        {role}
                      </span>
                    ) : null}
                    <span className="shrink-0 text-2xs text-muted-foreground tabular-nums">
                      {formatRelativeTimeLabel(thread.updatedAt, m, Date.parse(now))}
                    </span>
                  </span>
                  <span className="min-w-0 truncate text-2xs text-muted-foreground">{detail}</span>
                </span>
              </ThreadHoverCardTrigger>
            </li>
          );
        })}
      </ul>
      {folded.length > 0 ? (
        <ThreadDetailsControl
          size="sm"
          variant="ghost-muted"
          part="row"
          aria-expanded={showSettled}
          className="w-full"
          onClick={() => setShowSettled((value) => !value)}
        >
          <ChevronDownIcon
            aria-hidden
            className={cn(THREAD_DETAILS_PANEL_CHEVRON_CLASS, !showSettled && "-rotate-90")}
          />
          <span className="min-w-0 flex-1 truncate text-left text-sm">
            {showSettled ? (
              <T>Hide settled</T>
            ) : (
              <T>
                Show <Var>{folded.length}</Var> settled
              </T>
            )}
          </span>
        </ThreadDetailsControl>
      ) : null}
    </ThreadDetailsSection>
  );
}

import { useMessages } from "gt-react";

import { cn } from "~/lib/utils";

import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import type { PullRequestReviewerEntry } from "./pullRequestDetail.logic";
import {
  PullRequestActorLabel,
  PullRequestReviewOutcomeAvatarBadge,
  pullRequestReviewOutcomeLabel,
  pullRequestReviewOutcomeRingClassName,
  pullRequestReviewOutcomeStaleLabel,
} from "./pullRequestPresentation";

export function PullRequestReviewerAvatars({
  entries,
  className,
}: {
  entries: ReadonlyArray<PullRequestReviewerEntry>;
  className?: string;
}) {
  const resolve = useMessages();
  return (
    <span className={cn("flex items-center -space-x-1", className)}>
      {entries.map((entry) => {
        const login = entry.actor?.login ?? "ghost";
        const named =
          entry.actor?.name && entry.actor.name !== login
            ? `${entry.actor.name} (@${login})`
            : login;
        const verdict = entry.outcome
          ? entry.stale
            ? pullRequestReviewOutcomeStaleLabel(entry.outcome, resolve)
            : pullRequestReviewOutcomeLabel(entry.outcome, resolve)
          : null;
        return (
          <SharedTooltipTrigger
            key={entry.key}
            render={
              <span
                className={cn(
                  "relative rounded-full hover:z-10",
                  entry.outcome
                    ? pullRequestReviewOutcomeRingClassName(entry.outcome, entry.stale)
                    : undefined,
                )}
              />
            }
            label={verdict ? `${named}: ${verdict}` : named}
            side="bottom"
          >
            <PullRequestActorLabel actor={entry.actor} tooltip={false} variant="avatar" />
            {entry.outcome ? (
              <>
                <PullRequestReviewOutcomeAvatarBadge outcome={entry.outcome} stale={entry.stale} />
                <span className="sr-only">{verdict}</span>
              </>
            ) : null}
          </SharedTooltipTrigger>
        );
      })}
    </span>
  );
}

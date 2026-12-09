import type { ContextMenuItem } from "@t3tools/contracts/ipc";
import type { TimestampFormat } from "@t3tools/contracts/settings";
import {
  snoozeDrillDownMenu,
  type SnoozeMenuNode,
} from "@t3tools/client-runtime/state/thread-settled";
import { mSource } from "gt-react";

import type { MessageResolver } from "../i18n/messages";
import { formatShortTimestamp } from "../timestampFormat";

export function resolveSnoozeDrillDown(
  now: Date,
  timestampFormat: TimestampFormat,
  resolve: MessageResolver = mSource,
): ReadonlyArray<SnoozeMenuNode> {
  return snoozeDrillDownMenu(
    now,
    (date) => formatShortTimestamp(date.toISOString(), timestampFormat),
    resolve,
  );
}

/** The drill-downs as menu items; the first starts a new group when presets come before it. */
export function snoozeDrillDownItems(
  drillDown: ReadonlyArray<SnoozeMenuNode>,
  afterPresets: boolean,
): Array<ContextMenuItem<`snooze:${string}`>> {
  const toItem = (node: SnoozeMenuNode): ContextMenuItem<`snooze:${string}`> => ({
    id: `snooze:${node.id}`,
    label: node.label,
    ...(node.children ? { children: node.children.map(toItem) } : {}),
  });
  return drillDown.map((node, index) => ({
    ...toItem(node),
    separatorBefore: index === 0 && afterPresets,
  }));
}

/** Puts the drill-downs between a snooze submenu's presets and Custom. */
export function withSnoozeDrillDown<Id extends string>(
  children: ReadonlyArray<ContextMenuItem<Id>>,
  drillDown: ReadonlyArray<SnoozeMenuNode> | undefined,
): Array<ContextMenuItem<Id | `snooze:${string}`>> {
  if (!drillDown || drillDown.length === 0) return [...children];
  const customIndex = children.findIndex((item) => item.id === "snooze:custom");
  const presets = customIndex === -1 ? children : children.slice(0, customIndex);
  const rest = customIndex === -1 ? [] : children.slice(customIndex);
  return [
    ...presets,
    ...snoozeDrillDownItems(drillDown, presets.length > 0),
    ...rest.map((item, index) => (index === 0 ? { ...item, separatorBefore: true } : item)),
  ];
}

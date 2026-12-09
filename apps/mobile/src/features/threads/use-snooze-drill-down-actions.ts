import type { MenuAction } from "@react-native-menu/menu";
import {
  localSnoozeDate,
  snoozeDrillDownMenu,
  type SnoozeMenuNode,
} from "@t3tools/client-runtime/state/thread-settled";
import { useMessages } from "gt-react-native";
import { useMemo } from "react";

// The fallback dialog dispatches each choice by id, so snooze entries always carry one.
type SnoozeMenuAction = MenuAction & { readonly id: string };

/** A row's "In" and "Another day" snooze drill-downs, rebuilt daily rather than each minute. */
export function useSnoozeDrillDownActions(enabled: boolean, minute: string): SnoozeMenuAction[] {
  const m = useMessages();
  const day = enabled ? localSnoozeDate(new Date(minute)) : null;
  return useMemo(() => {
    if (day === null) return [];
    const toAction = (node: SnoozeMenuNode): SnoozeMenuAction => ({
      id: `snooze:${node.id}`,
      title: node.label,
      ...(node.children ? { subactions: node.children.map(toAction) } : {}),
    });
    return snoozeDrillDownMenu(new Date(`${day}T00:00:00`), undefined, m).map(toAction);
  }, [m, day]);
}

/** A flat dialog can't drill down, so it offers only the leaf choices. */
export function isLeafSnoozeAction(action: object): boolean {
  return !("subactions" in action);
}

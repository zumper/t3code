import type { TimestampFormat } from "@t3tools/contracts/settings";
import type { SnoozeMenuNode } from "@t3tools/client-runtime/state/thread-settled";
import { useMessages } from "gt-react";
import type { ReactNode } from "react";

import { resolveSnoozeDrillDown } from "../snoozeDrillDown.logic";
import { MenuItem, MenuSeparator, MenuSub, MenuSubPopup, MenuSubTrigger } from "../ui/menu";

/** The snooze dropdown's "In" and "Another day" drill-downs, between the presets and Custom. */
export function SnoozeDrillDownMenuItems(props: {
  open: boolean;
  timestampFormat: TimestampFormat;
  onPick: (id: string) => void;
}) {
  const messages = useMessages();
  const drillDown = props.open
    ? // oxlint-disable-next-line react/purity -- Read only while the menu is open, so each opening reads a fresh time.
      resolveSnoozeDrillDown(new Date(), props.timestampFormat, messages)
    : [];
  const renderNode = (node: SnoozeMenuNode): ReactNode =>
    node.children ? (
      <MenuSub key={node.id}>
        <MenuSubTrigger>{node.label}</MenuSubTrigger>
        <MenuSubPopup>{node.children.map(renderNode)}</MenuSubPopup>
      </MenuSub>
    ) : (
      <MenuItem
        key={node.id}
        onClick={(event) => {
          event.stopPropagation();
          props.onPick(node.id);
        }}
      >
        {node.label}
      </MenuItem>
    );
  return (
    <>
      {drillDown.map(renderNode)}
      <MenuSeparator />
    </>
  );
}

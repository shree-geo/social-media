"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { createContext, useContext, useRef, type ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * Menu of actions that opens from a button. Built on Radix Dropdown Menu: arrow keys, type-ahead,
 * Escape, outside click and focus return to the button are handled for you.
 *
 *   <Menu trigger={<Button variant="secondary">More</Button>}>
 *     <MenuItem onSelect={() => …}>Skip ahead</MenuItem>
 *     <MenuItem danger onSelect={() => …}>Cancel order</MenuItem>
 *   </Menu>
 *
 * An item's action runs after the menu has closed and focus is back on the button, so an action
 * that opens a dialog hands the dialog the button to return focus to, not the vanished item.
 */

const QueueContext = createContext<(action: () => void) => void>(() => undefined);

export function Menu({ trigger, children, align = "end" }: { trigger: ReactNode; children: ReactNode; align?: "start" | "center" | "end" }) {
  const queued = useRef<(() => void) | null>(null);
  const queue = (action: () => void) => {
    queued.current = action;
  };
  return (
    <QueueContext.Provider value={queue}>
      <Dropdown.Root>
        <Dropdown.Trigger asChild>{trigger}</Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content
            align={align}
            sideOffset={4}
            onCloseAutoFocus={() => {
              const run = queued.current;
              queued.current = null;
              run?.();
            }}
            className="z-menu min-w-52 overflow-hidden rounded-panel border border-line bg-surface py-1 shadow-lg outline-none"
          >
            {children}
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
    </QueueContext.Provider>
  );
}

export function MenuItem({ onSelect, danger = false, children }: { onSelect: () => void; danger?: boolean; children: ReactNode }) {
  const queue = useContext(QueueContext);
  return (
    <Dropdown.Item
      onSelect={() => queue(onSelect)}
      className={cx(
        "flex min-h-9 w-full cursor-pointer items-center px-4 text-left text-sm outline-none data-[highlighted]:bg-sunken",
        danger ? "text-danger" : "text-ink",
      )}
    >
      {children}
    </Dropdown.Item>
  );
}

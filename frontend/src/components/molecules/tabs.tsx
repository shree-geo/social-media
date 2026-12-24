"use client";

import * as RadixTabs from "@radix-ui/react-tabs";
import { createContext, useContext, type ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * Tabs for switching what one screen shows. Built on Radix Tabs, so the arrow keys, Home and End
 * move between tabs, only the active tab is in the Tab order, and the roles and `aria-controls`
 * links are set for screen readers. Controlled: pass `value` and `onValueChange`.
 *
 *   <Tabs value={view} onValueChange={setView}>
 *     <TabList label="Show"><Tab value="open">Open</Tab><Tab value="all">All</Tab></TabList>
 *     <TabPanel value={view}>…the list for the chosen tab…</TabPanel>
 *   </Tabs>
 *
 * Filters that do not change the whole view (status, channel) are not tabs: use `Chip`.
 */

type TabVariant = "segmented" | "plain";
const VariantContext = createContext<TabVariant>("segmented");

export function Tabs({ value, onValueChange, children, className }: { value: string; onValueChange: (value: string) => void; children: ReactNode; className?: string }) {
  return (
    <RadixTabs.Root value={value} onValueChange={onValueChange} className={className}>
      {children}
    </RadixTabs.Root>
  );
}

/** `segmented`: a sunken track with the chosen tab raised (compact); `fill` spreads the tabs across the full width. `plain`: flat tabs for a toolbar. */
export function TabList({ label, variant = "segmented", fill = false, className, children }: { label: string; variant?: TabVariant; fill?: boolean; className?: string; children: ReactNode }) {
  return (
    <VariantContext.Provider value={variant}>
      <RadixTabs.List
        aria-label={label}
        className={cx(
          variant === "segmented" ? "gap-1 rounded-control bg-sunken p-1" : "flex flex-wrap gap-1",
          variant === "segmented" && (fill ? "grid w-full auto-cols-fr grid-flow-col" : "inline-flex"),
          className,
        )}
      >
        {children}
      </RadixTabs.List>
    </VariantContext.Provider>
  );
}

export function Tab({ value, hideBelowMd = false, className, children }: { value: string; hideBelowMd?: boolean; className?: string; children: ReactNode }) {
  const variant = useContext(VariantContext);
  return (
    <RadixTabs.Trigger
      value={value}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 text-sm font-medium whitespace-nowrap transition-colors",
        variant === "segmented"
          ? "min-h-8 shrink-0 rounded-md px-3 text-ink-muted hover:text-ink data-[state=active]:bg-surface data-[state=active]:text-ink data-[state=active]:shadow-sm"
          : "min-h-9 rounded-control px-3 text-ink-muted hover:bg-sunken hover:text-ink data-[state=active]:bg-primary-soft data-[state=active]:text-primary",
        hideBelowMd && "max-md:hidden",
        className,
      )}
    >
      {children}
    </RadixTabs.Trigger>
  );
}

/** The content for one tab. Pass the current value so it is always shown and named by its tab. */
export function TabPanel({ value, className, children }: { value: string; className?: string; children: ReactNode }) {
  return (
    <RadixTabs.Content value={value} tabIndex={-1} className={cx("outline-none", className)}>
      {children}
    </RadixTabs.Content>
  );
}

"use client";

/**
 * Shared table parts, so every table looks and behaves the same.
 *
 *   <TableCard label="Activity" footer={<Pager … />} dimmed={isPlaceholderData}>
 *     <Table minWidth={720}>
 *       <Thead><Tr><Th>When</Th><Th align="right">Amount</Th></Tr></Thead>
 *       <Tbody><Tr><Td>…</Td><Td align="right" numeric>…</Td></Tr></Tbody>
 *     </Table>
 *   </TableCard>
 *
 * `list` (default) is the framed list look: header band, roomy cells. `plain` adds only the
 * table-level styling (text size, header colour, a line between rows) and leaves cell padding
 * to the caller, for tables inside panels and on the dashboard.
 */

import { createContext, useContext, type HTMLAttributes, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes } from "react";

type Variant = "list" | "plain";
type Section = "head" | "body";

const VariantContext = createContext<Variant>("list");
const SectionContext = createContext<Section>("body");

function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

/** The rounded frame around a list table. The scroll area can be reached with the keyboard. `relative` keeps
 * screen-reader-only text inside it; without it that text makes the whole page scroll sideways on a phone. */
export function TableCard({
  label,
  footer,
  dimmed = false,
  children,
}: {
  /** Names the scrollable area for screen readers, e.g. "Activity". */
  label: string;
  footer?: ReactNode;
  /** Fades the table while the next page loads. */
  dimmed?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-panel border border-line bg-surface">
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className={cx(
          "relative overflow-x-auto transition-opacity focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
          dimmed && "opacity-60",
        )}
      >
        {children}
      </div>
      {footer}
    </div>
  );
}

export function Table({
  variant = "list",
  minWidth,
  caption,
  className,
  children,
}: {
  variant?: Variant;
  /** Below this width the table scrolls sideways instead of squeezing. */
  minWidth?: number;
  /** Screen-reader-only title. */
  caption?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <VariantContext.Provider value={variant}>
      <table className={cx("w-full text-left", variant === "plain" && "text-sm", className)} style={minWidth ? { minWidth } : undefined}>
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </VariantContext.Provider>
  );
}

export function Thead({ sticky = false, className, children }: { sticky?: boolean; className?: string; children: ReactNode }) {
  const variant = useContext(VariantContext);
  return (
    <SectionContext.Provider value="head">
      <thead
        className={cx(
          variant === "list" ? "border-b border-line bg-sunken/60 text-sm text-ink-muted" : "text-ink-muted",
          sticky && "sticky top-0 bg-surface",
          className,
        )}
      >
        {children}
      </thead>
    </SectionContext.Provider>
  );
}

export function Tbody({ className, children }: { className?: string; children: ReactNode }) {
  const variant = useContext(VariantContext);
  return (
    <SectionContext.Provider value="body">
      <tbody className={cx(variant === "plain" && "tabular", className)}>{children}</tbody>
    </SectionContext.Provider>
  );
}

export function Tr({
  keepLastDivider = false,
  className,
  children,
  ...props
}: HTMLAttributes<HTMLTableRowElement> & { keepLastDivider?: boolean }) {
  const variant = useContext(VariantContext);
  const section = useContext(SectionContext);
  const body =
    variant === "list"
      ? cx("border-b border-line align-top", !keepLastDivider && "last:border-b-0")
      : "border-t border-line";
  return (
    <tr className={cx(section === "body" && body, className)} {...props}>
      {children}
    </tr>
  );
}

export function Th({
  align = "left",
  hideBelow,
  className,
  children,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement> & { align?: "left" | "right"; hideBelow?: "sm" }) {
  const variant = useContext(VariantContext);
  return (
    <th
      scope="col"
      className={cx(
        "font-medium",
        variant === "list" && "px-4 py-3",
        align === "right" && "text-right",
        hideBelow === "sm" && "hidden sm:table-cell",
        className,
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function Td({
  align = "left",
  numeric = false,
  hideBelow,
  className,
  children,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement> & { align?: "left" | "right"; numeric?: boolean; hideBelow?: "sm" }) {
  const variant = useContext(VariantContext);
  return (
    <td
      className={cx(
        variant === "list" && "px-4 py-3",
        align === "right" && "text-right",
        numeric && "tabular",
        hideBelow === "sm" && "hidden sm:table-cell",
        className,
      )}
      {...props}
    >
      {children}
    </td>
  );
}

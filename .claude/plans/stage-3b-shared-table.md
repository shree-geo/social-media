# Stage 3B: shared Table

Approved by the user on 2026-12-24 ("ok approved start stage 3b"). Part of `ui-ux-roadmap.md`. Rule: no commit until the work is verified and the user approves.

## Problem
- 12 hand-rolled `<table>` blocks, each repeating the same header band, cell padding, row dividers, scroll wrapper and loading dimming.
- Wide tables scroll sideways, but the scroll area cannot be reached with the keyboard.
- The four dashboard report tables have `<th>` without `scope`, so screen readers cannot tell columns from rows.
- Where: activity, not-sent, admin overview, admin tenants list, admin deliveries, admin emails (six "list" tables); admin tenant-detail payments; order-detail items; four dashboard report tables.

## Design (presentation only, no data or logic changes)
- New `components/table.tsx` with small parts: `TableCard`, `Table`, `Thead`, `Th`, `Tr`, `Td`.
- `TableCard`: the rounded bordered frame and the sideways scroll area. It is a labelled region that can take keyboard focus, so wide tables can be scrolled with the arrow keys. Optional `footer` slot (used for the Pager) and `dimmed` for the "loading next page" fade.
- `Table`: the `<table>` element with an optional `minWidth`, an optional screen-reader-only `caption`, and a `variant`:
  - `list` (default): header band, roomy cells, divider lines. Matches the six admin and tenant list tables.
  - `plain`: no frame, tight rows, for the dashboard reports and the order items table.
- `Th`: sets `scope="col"` by default; props for `align="right"`, optional width class, `hideBelow="sm"`.
- `Td`: props for `align="right"`, `numeric` (tabular figures), `nowrap`. Extra `className` still allowed for one-off needs.
- `Thead` supports `sticky` for the long sales table.
- Looks stay the same as today (same tokens, same spacing); the gain is one place to change and the accessibility fixes above.

## Steps
1. Add `components/table.tsx`.
2. Convert the six list tables.
3. Convert tenant-detail payments. The order items table keeps its own markup (totals footer and its own spacing); it only gets `scope` on its headers and a focusable, labelled scroll area.
4. Convert the four dashboard report tables.
5. Update `docs/ui-ux-tracker.md` for the table issue.

## Not in this stage
- Card layouts for phones (tables keep scrolling sideways), sorting, column selection.
- No backend changes, no new dependency.

## Verification
- ESLint, `tsc`, `next build`.
- Browser as the local QA accounts: activity log, not-sent, dashboard (all four report tables), order detail items; admin pages where the QA data allows. Check keyboard focus on the scroll area, phone width, light and dark.
- Compare each page against how it looked before (screenshots) so nothing shifts.
- Report results and ask before committing.

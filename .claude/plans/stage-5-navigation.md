# Stage 5: navigation, tabs and menus

Status: plan only, waiting for the user's approval. No commit until verified and approved.

## Goal
One consistent way to move around and to switch views, with correct keyboard behaviour and screen-reader roles.

## Findings today
- 7 screens use hand-written tabs or segmented buttons with `role="tab"` but none of the arrow-key behaviour: orders, leads, deliveries, inbox (all, waiting, mine; people, chats), admin emails, admin businesses filter, dashboard period picker.
- Each detail page builds its own "back" link (about 10 copies of the ArrowLeft plus link markup). There are no breadcrumbs.
- The order "More" menu is a hand-built details popup. Focus is lost after Cancel order closes it. Outside click and Escape are handled by hand.
- Page headers differ between tenant and admin shells in spacing.

## Proposed work
1. Radix Tabs (new dependency `@radix-ui/react-tabs`) wrapped once as `components/molecules/tabs.tsx` in the compact style. Replace the hand-built tab groups. Keep each screen's state and URLs the same. Filters that are not true tabs (status filters on admin businesses) stay as Chips.
2. Radix Dropdown Menu (`@radix-ui/react-dropdown-menu`) wrapped as `components/molecules/menu.tsx`. Replace the order More menu and the site header menu. Fixes focus return, Escape, arrow keys.
3. One `PageBack` or breadcrumb molecule: "Orders / ORD-2026-000001". Replace the ~10 hand-written back links on detail pages and wizards. Phone shows only the parent link.
4. Page header spacing: one rule shared by `PageHeader` for tenant and admin.
5. Sidebar: review grouping and active state with you in the browser; change only what you pick.

## Decisions needed from you
- Approve the two new Radix packages (Tabs and Dropdown Menu). Both are small and headless like Dialog and Toast.
- Breadcrumbs: full trail on desktop with back-only on phone (recommended), or back link only everywhere.
- Segmented controls inside the inbox thread (Lead, Support, Spam) are toggles, not tabs; keep them as chips (recommended).

## Verification
ESLint, tsc, production build. In Chrome: arrow keys, Home and End on each tab group, Escape and focus return on the menus, deep links and back button, phone width, light and dark. Report with screenshots, then ask before committing. No backend change.

## As built (2026-12-24)
Decisions taken (the user said "start execution" after the plan): both Radix packages approved; breadcrumbs full trail on desktop and back-only on phone; Lead/Support/Spam stay as pressed buttons.
- New dependencies `@radix-ui/react-tabs` and `@radix-ui/react-dropdown-menu` (lockfile updated with only those additions).
- `components/molecules/tabs.tsx` (Tabs, TabList with segmented or plain look and a `fill` option, Tab, TabPanel). Used by orders, deliveries, leads (Follow up, List, Board), the inbox view tabs and admin emails. Each tab's content sits in a TabPanel so the tab and panel are linked for screen readers.
- Filters that are not tabs became Chips: admin businesses filter and the dashboard period picker (now pressed buttons, not fake tabs).
- `components/molecules/menu.tsx` (Menu, MenuItem on Radix Dropdown Menu). The order More menu uses it. An item's action runs after the menu closes and focus is back on the button, so the Cancel order dialog returns focus to More (this was the bug).
- `components/molecules/breadcrumbs.tsx`. Replaced the hand-written back links on order, lead, customer, new order, new package, new business and business detail, and the WhatsApp, Messenger and Instagram wizards. Removed the unused `BackLink`.
- The public site's phone menu stays a native `details` element on purpose: that page is a Server Component and the menu works without JavaScript.
- Page header spacing: tenant and admin pages already use the same padding classes (`px-4 py-6 sm:px-8 sm:py-8`), so nothing needed changing. Page widths differ on purpose per page.
- Sidebar grouping: not changed; needs a walkthrough with the user.
- Verified: ESLint, tsc, production build. In Chrome (the user's own tenant, read-only: no data was changed): roving tab stop, arrow and Home keys, panel linked to tab, orders, leads, deliveries and inbox layouts, More menu open/arrow/Escape, Cancel order dialog opens and returns focus to More on Escape (order stayed New), breadcrumbs on order, new order and WhatsApp wizard.
- Checked afterwards: phone width (430px) on orders, order detail, leads, lead detail, customer, Messenger and inbox: back-only breadcrumb, Board tab hidden, no sideways scroll. With a super admin session: emails tabs (arrow key moves tab, panel linked), businesses chips filter the list, breadcrumbs on business detail, add a business and new package, and the six business-detail dialogs (record payment, extend, change package, suspend, cancel subscription, edit) open, trap focus, close on Escape and return focus to their button. Reset login is an inline confirmation (cancelled, nothing changed).
- Not checked: the admin pages at phone width (the browser window would not resize). Known and left alone: the lead detail header is cramped on a phone (name wraps beside the buttons), which existed before this stage.

## Sidebar review (2026-12-24)
- Bug fixed: on a business detail page (`/admin/tenants/<id>`) no admin sidebar item was highlighted, because Businesses matched only its exact path. Businesses now stays active for detail pages and not for `/admin/tenants/new`, where "Add a business" is active. Checked in Chrome as super admin.
- Tenant sidebar: active state uses the path prefix, so order detail, new order and the channel wizards keep their parent highlighted by design. Not re-checked in Chrome (the tenant session ended when the admin login replaced it).
- Decided by the user (option 2, my recommendation): the admin sidebar is now grouped Platform (Overview, Businesses, Packages), Monitoring (Failed incoming, Emails) and Account (Settings, My account). "Add a business" left the sidebar; the Businesses page keeps its button, and Businesses stays highlighted on the add page. Headings show from `lg` up; on a phone the items stay one scrolling row. Checked in Chrome on desktop: headings, items and highlight on the add page, business detail and emails. Admin sidebar at phone width is still unchecked (window will not resize).
- Was open: grouping. Tenant sidebar has Sell, Deliver and collect, Set up. Admin sidebar is a flat list of 8, and "Add a business" is an action that is also a button on the Businesses page.

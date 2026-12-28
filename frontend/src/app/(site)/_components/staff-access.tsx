import { getTranslations } from "next-intl/server";

import { cx } from "@/lib/cx";

const LOOK = {
  all: "bg-(--sc-ring-main) text-(--sc-on-ring-main) font-semibold",
  work: "bg-(--sc-brand-accent) text-on-attention font-semibold",
  look: "bg-site text-ink-muted font-medium max-site-wide:whitespace-nowrap",
} as const;

/** A bar over one or more columns; without a look, the person cannot open that part. */
type Bar = { span?: 1 | 2 | 4; look?: keyof typeof LOOK; text: string };

const SPAN = { 1: "", 2: "col-span-2", 4: "col-span-4" } as const;

/**
 * Who can open what. It must say the same as ROLE_PERMISSIONS in backend/app/core/permissions.py.
 * On small screens a row is a grid with the person's name on its own line. Browsers forget that such a table is a table,
 * so the roles are written out for screen readers.
 */
export async function StaffAccess() {
  const t = await getTranslations("Site");
  const look: Bar = { look: "look", text: t("staff_look") };
  const none: Bar = { text: t("staff_none") };
  const people: { name: string; bars: Bar[] }[] = [
    { name: t("roleOwner"), bars: [{ span: 4, look: "all", text: t("staff_all") }] },
    { name: t("roleSales"), bars: [{ span: 2, look: "work", text: t("staff_sales") }, look, none] },
    { name: t("roleRider"), bars: [none, look, { span: 2, look: "work", text: t("staff_rider") }] },
    { name: t("roleAccountant"), bars: [none, look, none, { look: "work", text: t("staff_accountant") }] },
  ];
  const row = "grid grid-cols-4 site-wide:table-row";
  return (
    <table role="table" className="mt-5.5 block w-full table-fixed border-separate border-spacing-0 text-left site-wide:mt-10 site-wide:table">
      <thead role="rowgroup" className="block site-wide:table-header-group">
        <tr role="row" className={row}>
          <td role="cell" className="hidden w-50 site-wide:table-cell" />
          {[t("partChat"), t("partOrder"), t("partDelivery"), t("partPayment")].map((name) => (
            <th key={name} role="columnheader" scope="col" className="pb-2 pl-0.5 text-site-small font-semibold text-ink-muted site-wide:pb-3 site-wide:pl-4.5">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block site-wide:table-row-group">
        {people.map(({ name, bars }) => (
          <tr key={name} role="row" className={cx(row, "border-t border-line pt-3 pb-3.5")}>
            <th role="rowheader" scope="row" className="col-span-full pb-2 text-site-intro leading-snug font-semibold site-wide:h-21 site-wide:border-t site-wide:border-line site-wide:pr-3 site-wide:pb-0">
              {name}
            </th>
            {bars.map(({ span = 1, look: kind, text }, i) => (
              <td key={i} role="cell" colSpan={span} className={cx("relative pr-1 last:pr-0 site-wide:h-21 site-wide:border-t site-wide:border-line site-wide:py-3 site-wide:pr-2", SPAN[span])}>
                {kind ? (
                  <span className={cx("flex h-13 items-center rounded-site-control px-1.5 text-site-small leading-tight site-wide:h-15 site-wide:px-4.5 site-wide:text-site-body", LOOK[kind])}>{text}</span>
                ) : (
                  <span className="sr-only">{text}</span>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/** A box: what the app does, with a small example of how it looks under it. */
function Feature({ title, text, wide, children }: { title: string; text: string; wide?: string; children: ReactNode }) {
  return (
    <li className={cx("flex flex-col rounded-site-box border border-line px-5 pt-5.5 pb-5 site-wide:px-7 site-wide:pt-7 site-wide:pb-6.5", wide ?? "site-wide:col-span-4")}>
      <h3 className="text-site-intro leading-snug font-bold">{title}</h3>
      <p className="mt-1 text-balance text-ink-muted">{text}</p>
      <div className={cx("mt-5.5 rounded-site-control bg-site-quiet px-4.5 py-1.5", wide && "flex flex-1 flex-col justify-center")}>{children}</div>
    </li>
  );
}

/** One line of an example: a name, a word or an amount on the right, and for chats the message between them. */
function Line({ name, message, value }: { name: string; message?: string; value: string }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3.5 text-site-small leading-snug not-first:border-t not-first:border-line">
      {message ? (
        <>
          <span className="w-11.5 shrink-0 font-semibold site-menu:w-32">{name}</span>
          <span lang="ne-Latn" className="flex-1 text-ink-muted">
            {message}
          </span>
        </>
      ) : (
        <span className="text-ink-muted">{name}</span>
      )}
      <span className="text-right font-semibold">{value}</span>
    </div>
  );
}

/** The five things the app does. The names and amounts are made up, and the page says so. */
export async function FeatureGrid() {
  const t = await getTranslations("Site");
  return (
    <ul className="mt-6.5 grid gap-3.5 site-wide:mt-10 site-wide:grid-cols-12 site-wide:gap-5">
      <Feature title={t("about_chat_title")} text={t("about_chat_text")} wide="site-wide:col-span-7">
        <Line name={t("about_ex_name1")} message={t("about_ex_msg1")} value="WhatsApp" />
        <Line name={t("about_ex_name2")} message={t("about_ex_msg2")} value="Instagram" />
        <Line name={t("about_ex_name3")} message={t("about_ex_msg3")} value="Messenger" />
      </Feature>
      <Feature title={t("about_order_title")} text={t("about_order_text")} wide="site-wide:col-span-5">
        <Line name={t("about_ex_item")} value={t("about_ex_itemPrice")} />
        <Line name={t("about_ex_deliveryCost")} value={t("about_ex_deliveryPrice")} />
        <Line name={t("about_ex_total")} value={t("about_ex_totalPrice")} />
      </Feature>
      <Feature title={t("about_parcel_title")} text={t("about_parcel_text")}>
        <Line name={t("about_ex_rider")} value={t("about_ex_onWay")} />
        <Line name={t("about_ex_cash")} value={t("about_ex_totalPrice")} />
      </Feature>
      <Feature title={t("about_paid_title")} text={t("about_paid_text")}>
        {/* 2,000 of 3,200 is paid. The line under it says the same in words. */}
        <div className="mt-4 mb-2 h-2.5 overflow-hidden rounded-full bg-(--sc-ring-idle)" aria-hidden>
          <div className="h-full w-[62%] rounded-full bg-(--sc-brand-accent)" />
        </div>
        <div>
          <Line name={t("about_ex_paid")} value={t("about_ex_left")} />
        </div>
      </Feature>
      <Feature title={t("about_login_title")} text={t("about_login_text")}>
        <Line name={t("about_ex_riderRole")} value={t("about_ex_riderSees")} />
        <Line name={t("about_ex_accountant")} value={t("about_ex_accountantSees")} />
      </Feature>
    </ul>
  );
}

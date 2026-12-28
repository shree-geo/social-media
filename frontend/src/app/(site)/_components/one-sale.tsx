import { getTranslations } from "next-intl/server";

import { SaleMessage, SalePanel, SaleRow } from "./sale-panel";
import { SaleStory } from "./sale-story";

/** The words of "One sale, start to finish": one customer buys one pair of shoes. Drawn on the server; `SaleStory` only turns it. */
export async function OneSale({ id }: { id: string }) {
  const t = await getTranslations("Site");
  return (
    <SaleStory
      id={id}
      title={t("sale_title")}
      intro={t("sale_intro")}
      parts={{
        chat: {
          name: t("partChat"),
          big: t("sale_chat_big"),
          small: t("sale_chat_small"),
          panel: (
            <SalePanel title={t("partChat")} text={t("sale_chat_text")} head={t("sale_rajan")} status="WhatsApp" points={[t("sale_chat_1"), t("sale_chat_2"), t("sale_chat_3")]}>
              <div className="flex flex-col gap-2 py-2">
                <SaleMessage>{t("ex_msg")}</SaleMessage>
                <SaleMessage mine>{t("ex_msgReply")}</SaleMessage>
                <SaleMessage>{t("ex_msgPlace")}</SaleMessage>
              </div>
            </SalePanel>
          ),
        },
        order: {
          name: t("partOrder"),
          big: t("ex_totalPrice"),
          small: t("sale_order_small"),
          panel: (
            <SalePanel title={t("partOrder")} text={t("sale_order_text")} head={t("sale_order_head")} status={t("sale_confirmed")} points={[t("sale_order_1"), t("sale_order_2"), t("sale_order_3")]}>
              <SaleRow name={t("sale_shoes")} note={t("sale_pair")} value={t("ex_shoesPrice")} />
              <SaleRow name={t("partDelivery")} note={t("sale_address")} value={t("ex_deliveryPrice")} />
              <SaleRow name={t("sale_total")} note={t("sale_cod")} value={t("ex_totalPrice")} />
            </SalePanel>
          ),
        },
        delivery: {
          name: t("partDelivery"),
          big: t("sale_onWay"),
          small: t("sale_delivery_small"),
          panel: (
            <SalePanel title={t("partDelivery")} text={t("sale_delivery_text")} head={t("sale_delivery_head")} status={t("sale_onWay")} points={[t("sale_delivery_1"), t("sale_delivery_2"), t("sale_delivery_3")]}>
              <SaleRow name={t("sale_hari")} note={t("sale_ownRider")} value={t("sale_date")} />
              <SaleRow name={t("sale_place")} note={t("sale_nearBus")} value={t("sale_parcel")} />
              <SaleRow name={t("sale_cashToTake")} note={t("sale_atDoor")} value={t("ex_totalPrice")} />
            </SalePanel>
          ),
        },
        payment: {
          name: t("partPayment"),
          big: t("sale_paid"),
          small: t("sale_payment_small"),
          panel: (
            <SalePanel title={t("partPayment")} text={t("sale_payment_text")} head={t("sale_payment_head")} status={t("sale_paid")} points={[t("sale_payment_1"), t("paidBalance"), t("sale_payment_3")]}>
              <SaleRow name={t("sale_orderTotal")} note={t("sale_shoesDelivery")} value={t("ex_totalPrice")} />
              <SaleRow name={t("sale_cash")} note={t("sale_broughtBack")} value={t("ex_totalPrice")} />
              <SaleRow name={t("sale_left")} value={t("sale_zero")} />
            </SalePanel>
          ),
        },
      }}
    />
  );
}

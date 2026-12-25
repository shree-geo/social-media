"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";

/**
 * Words for the codes the API sends (order status, lead stage, channel, lead source, lost reason), in the
 * chosen language. The codes stay in the code; the words live in locales/<lang>/labels.json.
 * An unknown code is shown as it is.
 */
export function useLabels() {
  const t = useTranslations("Labels");
  return useMemo(() => {
    const pick = (group: string) => (key: string) => (t.has(`${group}.${key}`) ? t(`${group}.${key}`) : key);
    return {
      status: pick("Status"),
      stage: pick("Stage"),
      channel: pick("Channel"),
      leadSource: pick("LeadSource"),
      lostReason: pick("LostReason"),
      classification: pick("Classification"),
      paymentStatus: pick("PaymentStatus"),
      deliveryStatus: pick("DeliveryStatus"),
      deliveryMethod: pick("DeliveryMethod"),
      paymentMethod: pick("PaymentMethod"),
      deliveryAction: pick("DeliveryAction"),
      unit: pick("Unit"),
      roleHint: pick("RoleHint"),
      subscriptionStatus: pick("SubscriptionStatus"),
      billingCycle: pick("BillingCycle"),
      planLimit: pick("PlanLimit"),
      emailKind: pick("EmailKind"),
      platformRole: pick("PlatformRole"),
      /** The button wording for moving an order to a status ("Confirm order"); falls back to the status name. */
      statusAction: (key: string) => (t.has(`StatusAction.${key}`) ? t(`StatusAction.${key}`) : pick("Status")(key)),
    };
  }, [t]);
}

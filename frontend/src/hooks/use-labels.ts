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
    };
  }, [t]);
}

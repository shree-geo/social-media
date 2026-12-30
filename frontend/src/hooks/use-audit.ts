"use client";

import { useTranslations } from "next-intl";

import { prettyAction, valueGroups, type AuditWords } from "@/lib/audit";

/** Audit-log wording in the screen language: action names, group names and the words in change lines. */
export function useAuditText() {
  const t = useTranslations("Audit");
  const all = useTranslations();
  const words: AuditWords = {
    none: t("none"),
    yes: t("yes"),
    no: t("no"),
    was: (value) => t("was", { value }),
    field: (key) => (t.has(`field.${key}`) ? t(`field.${key}`) : null),
    value: (action, key, code) => {
      if (!/^[A-Za-z_]+$/.test(code)) return null; // a name or an amount, not a code
      const group = valueGroups(action, key).find((name) => all.has(`${name}.${code}`));
      return group ? all(`${group}.${code}`) : null;
    },
  };
  return {
    words,
    actionLabel: (action: string) => (t.has(`action.${action}`) ? t(`action.${action}`) : prettyAction(action)),
    groupLabel: (group: number) => t(`group.${group}`),
  };
}

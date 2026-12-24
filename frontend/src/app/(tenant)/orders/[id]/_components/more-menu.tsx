"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/atoms/button";
import { Menu, MenuItem } from "@/components/molecules/menu";

/** Less common steps (skip ahead, cancel) live here so the main button stays obvious. */
export function MoreMenu({ actions }: { actions: { key: string; label: string; danger: boolean; run: () => void }[] }) {
  const t = useTranslations("Orders");
  return (
    <Menu
      trigger={
        <Button variant="secondary">
          {t("more")}
          <ChevronDown className="size-4" aria-hidden />
        </Button>
      }
    >
      {actions.map((a) => (
        <MenuItem key={a.key} danger={a.danger} onSelect={a.run}>
          {a.label}
        </MenuItem>
      ))}
    </Menu>
  );
}

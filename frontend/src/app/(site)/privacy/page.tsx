import { getLocale } from "next-intl/server";

import { LegalPage } from "@/components/templates/legal-page";
import { brand } from "@/config/brand";
import { loadLegal } from "@/lib/legal";
import type { Locale } from "@/lib/locale";

const text = async () => loadLegal("privacy", (await getLocale()) as Locale);

export async function generateMetadata() {
  const { title, intro } = await text();
  return { title: `${title} · ${brand.name}`, description: intro };
}

/** Public address: Meta's app settings point to it. The words are in `locales/<language>/legal/privacy.json`. */
export default async function PrivacyPage() {
  return <LegalPage text={await text()} />;
}

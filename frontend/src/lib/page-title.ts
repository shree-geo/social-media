import { getTranslations } from "next-intl/server";

/** Browser-tab title in the chosen language: `export const generateMetadata = () => pageTitle("orders");` */
export async function pageTitle(key: string) {
  const t = await getTranslations("Titles");
  return { title: t(key) };
}

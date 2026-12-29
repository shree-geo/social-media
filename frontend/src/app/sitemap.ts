import type { MetadataRoute } from "next";

import { brand } from "@/config/brand";
import { routes } from "@/config/routes";

/** The pages a search engine should show. Log in pages and the app are left out. */
const PAGES = [routes.home, routes.about, routes.contact, routes.privacy, routes.terms, routes.dataDeletion];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((page) => ({ url: new URL(page, brand.website).href }));
}

import type { MetadataRoute } from "next";

import { brand } from "@/config/brand";

/** Public pages are open to crawlers (Meta checks the privacy policy URL); the app itself is behind login. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    host: brand.website,
    sitemap: `${brand.website}/sitemap.xml`,
  };
}

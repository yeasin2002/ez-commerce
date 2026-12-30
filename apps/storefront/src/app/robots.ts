import { SITE_URL } from "@/config/site";
import type { MetadataRoute } from "next";

// Private pages are not blocked here: a crawler has to open them to see that
// they are marked `noindex`.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

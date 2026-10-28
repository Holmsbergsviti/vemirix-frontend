import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/api/config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private, client-rendered, and the OAuth callback URL carries a code.
      disallow: ["/app/", "/auth/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

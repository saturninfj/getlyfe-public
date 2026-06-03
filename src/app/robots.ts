import type { MetadataRoute } from "next";

const SITE = "https://getlyfe.xyz";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        // Allow the public OG image endpoint so social crawlers
        // (Twitter/X, Facebook, Discord, Slack, WhatsApp, Threads, etc.)
        // can fetch the share-card PNG referenced from /share/p meta.
        // Without this, Twitter respects the blanket /api/ disallow and
        // refuses to render the Twitter card preview.
        allow: ["/", "/api/share/"],
        // Keep the rest of API + admin out of crawlers — no public
        // content there + risk of crawlers triggering rate-limit alarms.
        disallow: ["/api/", "/admin/", "/api/admin/"],
      },
    ],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}

import type { MetadataRoute } from "next";
import {
  fetchPerpMetaAndCtxs,
  fetchBuilderPerpMetaAndCtxs,
  fetchPerpDexs,
  fetchMarketViews,
} from "@/lib/hl-api";

const SITE = "https://getlyfe.xyz";

// Regenerate hourly — the per-asset URLs change as the universe/markets do,
// but crawlers don't need it fresher than this, and it keeps the HL fetches
// off the hot path.
export const revalidate = 3600;

// Only the flagship dexes are surfaced in the UI (native + xyz), so the
// sitemap mirrors that — no point advertising URLs the user can't browse to.
const ALLOWED_DEXES = new Set(["xyz"]);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${SITE}/markets`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE}/perps`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE}/leaderboard`, lastModified: now, changeFrequency: "hourly", priority: 0.7 },
    { url: `${SITE}/screener`, lastModified: now, changeFrequency: "daily", priority: 0.5 },
    { url: `${SITE}/docs`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
  ];

  // Perp detail pages: /perps/<encoded universe name> (native + builder dexes).
  try {
    const dexs = await fetchPerpDexs().catch(() => []);
    const builderNames: string[] = [];
    for (const d of dexs ?? []) {
      if (d && ALLOWED_DEXES.has(d.name)) builderNames.push(d.name);
    }
    const [native, ...builders] = await Promise.all([
      fetchPerpMetaAndCtxs().catch(() => null),
      ...builderNames.map((n) => fetchBuilderPerpMetaAndCtxs(n).catch(() => null)),
    ]);
    const names: string[] = [];
    if (native) names.push(...native[0].universe.map((u) => u.name));
    for (const b of builders) if (b) names.push(...b[0].universe.map((u) => u.name));
    for (const name of names) {
      entries.push({
        url: `${SITE}/perps/${encodeURIComponent(name)}`,
        lastModified: now,
        changeFrequency: "hourly",
        priority: 0.6,
      });
    }
  } catch {
    // Static entries already pushed — skip perp URLs on failure.
  }

  // Market detail pages: binary → /markets/<outcomeId>, multi → /markets/q/<questionId>.
  // One canonical URL per market (the detail pages canonicalize the same way).
  try {
    const views = await fetchMarketViews();
    for (const v of views) {
      if (v.kind === "multi" && v.questionId != null) {
        entries.push({
          url: `${SITE}/markets/q/${v.questionId}`,
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.6,
        });
      } else if (v.id.startsWith("binary:")) {
        entries.push({
          url: `${SITE}/markets/${v.id.slice("binary:".length)}`,
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.6,
        });
      }
    }
  } catch {
    // Skip market URLs on failure.
  }

  return entries;
}

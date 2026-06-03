import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { CARD_VERSION } from "@/lib/share-card";

type ShareParams = {
  pnl?: string;
  pct?: string;
  asset?: string;
  side?: string;
  lev?: string;
  entry?: string;
  exit?: string;
  dur?: string;
  handle?: string;
  ctx?: string;
};

function fmtUsd(v: number): string {
  const abs = Math.abs(v);
  const sign = v >= 0 ? "+" : "−";
  return `${sign}$${abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Determine the canonical origin of the current request from headers.
 *  Falls back to NEXT_PUBLIC_SITE_URL, then hardcoded prod URL. Used so
 *  /api/share/pnl loads from the same host that's serving /share/p —
 *  staging hits staging, prod hits prod, no cross-host 404s. */
async function origin(): Promise<string> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "https";
    if (host) return `${proto}://${host}`;
  } catch {}
  return process.env.NEXT_PUBLIC_SITE_URL || "https://getlyfe.xyz";
}

function buildImgUrl(
  base: string,
  params: ShareParams,
  fmt: "og" | "square" | "story"
): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (!v) continue;
    // Strip cache-busters used purely to defeat social-platform URL
    // caching on the SHARE page (Twitter, etc.) — the OG image is
    // deterministic given the trade params, so keeping `t` here would
    // tank the edge-cache hit rate for no benefit.
    if (k === "t") continue;
    q.set(k, v);
  }
  q.set("fmt", fmt);
  // Cache-key version — bumping CARD_VERSION makes every image URL fresh,
  // so old shared links re-rendered through this page pick up the new
  // template instead of a stale CDN entry.
  q.set("cv", CARD_VERSION);
  return `${base}/api/share/pnl?${q.toString()}`;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<ShareParams>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const base = await origin();
  const pnl = Number(sp.pnl ?? 0);
  const pct = Number(sp.pct ?? 0);
  const asset = sp.asset ?? "BTC";
  const side = sp.side ?? "LONG";
  const lev = sp.lev;

  const title = `${fmtUsd(pnl)} (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%) — ${side} ${asset}${lev ? ` ${lev}×` : ""}`;
  const description = sp.handle
    ? `${asset} trade on Hyperliquid via @${sp.handle} on get lyfe.`
    : `Trade BTC, NVDA, gold, or bet on real events on Hyperliquid via get lyfe.`;
  // og:image / twitter:image MUST be the 1.91:1 standard so Twitter/X,
  // WhatsApp, LinkedIn, Threads render the large-image card. Square
  // (1080×1080) is kept for in-app preview + Instagram-style sharing.
  const ogImg = buildImgUrl(base, sp, "og");
  const squareImg = buildImgUrl(base, sp, "square");

  return {
    title: `${title} · get lyfe`,
    description,
    openGraph: {
      title,
      description,
      // Only the 1200×630 og variant in the link unfurl. WhatsApp +
      // X pick whichever og:image they see first, and a second
      // 1080×1080 square confused some WhatsApp Android builds into
      // rendering no preview at all (Wilsen 2026-05-26). The square
      // variant is still reachable directly via
      // /api/share/pnl?fmt=square for in-app Instagram-style shares
      // — it just doesn't need to be in the link-unfurl metadata.
      // Explicit type="image/png" helps WhatsApp Android render
      // preview reliably (some builds skip preview when type missing).
      images: [
        {
          url: ogImg,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: `${title} on get lyfe`,
        },
      ],
      siteName: "get lyfe",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      site: "@usegetlyfe",
      creator: sp.handle ? `@${sp.handle}` : "@usegetlyfe",
      title,
      description,
      images: [ogImg],
    },
  };
}

export default async function SharePage({
  searchParams,
}: {
  searchParams: Promise<ShareParams>;
}) {
  const sp = await searchParams;
  const base = await origin();
  const squareUrl = buildImgUrl(base, sp, "square");
  const storyUrl = buildImgUrl(base, sp, "story");
  const refTarget = sp.handle ? `${base}/?ref=${sp.handle}` : base;

  const pnl = Number(sp.pnl ?? 0);
  const pct = Number(sp.pct ?? 0);
  const tweetText = sp.handle
    ? `${fmtUsd(pnl)} (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%) trading on @usegetlyfe\n\nMy code: ${sp.handle}\n`
    : `${fmtUsd(pnl)} (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%) trading on get lyfe\n`;

  const shareUrl = `${base}/share/p?${new URLSearchParams(sp as Record<string, string>).toString()}`;
  const xIntent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    tweetText
  )}&url=${encodeURIComponent(shareUrl)}`;
  const threadsIntent = `https://www.threads.net/intent/post?text=${encodeURIComponent(
    `${tweetText}\n${shareUrl}`
  )}`;

  return (
    <div className="max-w-xl mx-auto py-10 px-4 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
          Share your P&amp;L
        </h1>
        <p className="text-sm text-muted-foreground">
          Open in a new tab to download, or use the buttons to share directly.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Square (Instagram feed · X)" url={squareUrl} ratio={1} />
        <Card
          title="Story (Instagram · Threads · X stories)"
          url={storyUrl}
          ratio={9 / 16}
        />
      </div>

      <div className="flex flex-wrap gap-2 justify-center">
        <a
          href={xIntent}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-mint inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs uppercase tracking-[0.15em]"
        >
          Share to X →
        </a>
        <a
          href={threadsIntent}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-xs uppercase tracking-[0.15em] hover:border-[var(--mint)]/40 transition"
        >
          Share to Threads
        </a>
        <a
          href={squareUrl}
          download="getlyfe-pnl.png"
          className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-xs uppercase tracking-[0.15em] hover:border-[var(--mint)]/40 transition"
        >
          Download square
        </a>
        <a
          href={storyUrl}
          download="getlyfe-pnl-story.png"
          className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-xs uppercase tracking-[0.15em] hover:border-[var(--mint)]/40 transition"
        >
          Download story
        </a>
      </div>

      <div className="text-center text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        <Link
          href={refTarget}
          className="hover:text-[var(--mint)] transition-colors"
        >
          ← Back to {base.replace(/^https?:\/\//, "")}
        </Link>
      </div>
    </div>
  );
}

function Card({
  title,
  url,
  ratio,
}: {
  title: string;
  url: string;
  ratio: number;
}) {
  return (
    <div className="space-y-2">
      <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {title}
      </div>
      <div
        className="rounded-lg overflow-hidden border border-border bg-card"
        style={{ aspectRatio: ratio }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="P&L card" className="w-full h-full object-cover" />
      </div>
    </div>
  );
}

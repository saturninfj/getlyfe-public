"use client";

import { useEffect, useRef, useState } from "react";
import { X, Copy, Download, Check, ExternalLink } from "lucide-react";
import { buildShareUrl, useEnsuredReferralHandle, type SharePayload } from "@/lib/share-pnl";
import { useHlAgent } from "@/lib/use-hl-agent";
import { deriveCardFields, CARD_VERSION } from "@/lib/share-card";
import { renderPnlCard, pnlCardBlob, warmPnlCard } from "@/lib/render-pnl-card";

/**
 * Share modal for any P&L payload (open or closed position).
 * Two main actions:
 *   - Copy link → shareable URL (OG image auto-renders when pasted)
 *   - Download PNG → fetches the OG image, blob-downloads it
 * Plus social intent shortcuts (Twitter / Threads / WhatsApp).
 */
export function SharePositionModal({
  payload,
  onClose,
}: {
  payload: Omit<SharePayload, "handle">;
  onClose: () => void;
}) {
  const { address } = useHlAgent();
  // Auto-ensure: if the wallet has no referral handle yet, one will be
  // derived from the address suffix and registered. Returns null until
  // the round-trip completes.
  const handle = useEnsuredReferralHandle(address);
  const fullPayload: SharePayload = { ...payload, handle };
  const shareUrl = buildShareUrl(fullPayload);

  // Card text fields — same derivation the edge OG route uses, so the
  // client-rendered card is pixel-identical to the social unfurl image.
  const fields = deriveCardFields({
    pct: payload.pct,
    asset: payload.asset,
    side: payload.side,
    lev: payload.lev,
    entry: payload.entry,
    exit: payload.exit,
    handle,
    ctx: payload.ctx,
    isLive: payload.live,
  });
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  // Short URL is fetched async on modal open. Falls back to the long
  // shareUrl while the request is in flight or if shortening failed.
  const [shortUrl, setShortUrl] = useState<string | null>(null);
  const copyUrl = shortUrl ?? shareUrl;

  // ESC to close
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Eager-load the template PNG + pixel font on open so the first canvas
  // render is instant.
  useEffect(() => {
    warmPnlCard();
  }, []);

  // Render the card client-side onto the canvas. Re-renders when the
  // referral handle resolves (refLine flips from getlyfe.xyz → ?ref=…).
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    renderPnlCard(c, fields).catch(() => {});
  }, [
    fields.move,
    fields.pctText,
    fields.pctColor,
    fields.entryExit,
    fields.refLine,
  ]);

  // Pre-warm the Vercel edge cache + fetch a short URL for copy/share.
  // Pre-warm reason: Satori cold-render is ~2-5s on edge. Firing the
  // OG fetch the moment the user opens Share means by the time they
  // paste, the edge cache is HOT and the social card renders instantly.
  useEffect(() => {
    if (!handle) return;
    const u = new URL(shareUrl);
    const og = new URL("/api/share/pnl", u.origin);
    for (const [k, v] of u.searchParams) {
      if (k === "t") continue; // edge cache key has no `t`
      og.searchParams.set(k, v);
    }
    // Warm only the OG (1200×630, for X/WA crawler unfurls). The portrait
    // card shown in the modal + download is now rendered client-side on a
    // canvas, so it needs no server round-trip.
    {
      const url = new URL(og);
      url.searchParams.set("fmt", "og");
      url.searchParams.set("cv", CARD_VERSION);
      fetch(url.toString(), { method: "GET", cache: "force-cache" }).catch(
        () => {},
      );
    }
    // Request a short URL in parallel — by the time the user clicks
    // Copy, the short version is ready. Falls back to long URL on
    // failure (KV down, etc.).
    fetch("/api/share/short", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: shareUrl }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { short?: string } | null) => {
        if (d?.short) setShortUrl(d.short);
      })
      .catch(() => {});
  }, [handle, shareUrl]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(copyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for non-secure-context browsers
      const ta = document.createElement("textarea");
      ta.value = copyUrl;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } finally {
        ta.remove();
      }
    }
  }

  async function downloadPng() {
    setDownloading(true);
    try {
      // Render the portrait card off-screen on a canvas and blob-download
      // it — no server fetch, so this is effectively instant.
      const blob = await pnlCardBlob(fields);
      const a = document.createElement("a");
      const safe = (payload.asset || "trade").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      a.href = URL.createObjectURL(blob);
      a.download = `getlyfe-${safe}-${Math.abs(payload.pnl).toFixed(0)}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      console.error("[share] download failed:", e);
      alert("Download gagal. Coba copy link aja.");
    } finally {
      setDownloading(false);
    }
  }

  const intentText = `${payload.pnl >= 0 ? "+" : "−"}$${Math.abs(payload.pnl).toFixed(2)} (${
    payload.pct >= 0 ? "+" : ""
  }${payload.pct.toFixed(2)}%) on ${payload.asset} ${payload.side ?? ""} via @usegetlyfe`;

  // Social intents use the SHORT url when available — looks cleaner in
  // posts and saves on share-text length.
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    intentText,
  )}&url=${encodeURIComponent(copyUrl)}`;
  const threadsUrl = `https://threads.net/intent/post?text=${encodeURIComponent(
    intentText + "\n\n" + copyUrl,
  )}`;
  const waUrl = `https://wa.me/?text=${encodeURIComponent(intentText + "\n" + copyUrl)}`;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: "rgba(5, 0, 20, 0.92)", backdropFilter: "blur(8px)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#ff00ff]/30 bg-gradient-to-b from-[#1a0033] to-[#0a0014] shadow-[0_0_40px_rgba(255,0,255,0.3)]">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#ff00ff]/20">
          <div className="flex items-center gap-3">
            <div className="text-xs uppercase tracking-[0.25em] font-bold text-[#00ffea]">
              Share Trade
            </div>
            {payload.live && (
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#ffaa44]">
                <span className="size-1.5 rounded-full bg-[#ffaa44] animate-pulse" />
                Live
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-white/50 hover:text-white"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Preview — portrait TCG card rendered client-side on a canvas
            (instant, no server round-trip). The OG meta on /share/p still
            uses the server-rendered 1.91:1 variant for X/WA unfurls. */}
        <div className="p-5 space-y-4">
          <div className="aspect-[896/1200] w-full rounded-lg overflow-hidden border border-[#00ffea]/20 bg-[#0a0014] flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className="w-full h-full object-contain"
              aria-label="P&L card preview"
            />
          </div>

          {/* Primary actions */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={copyLink}
              className="flex items-center justify-center gap-2 rounded-lg border border-[#00ffea]/40 bg-[#00ffea]/10 px-4 py-3 text-sm font-semibold uppercase tracking-[0.12em] text-[#00ffea] hover:bg-[#00ffea]/20 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="size-4" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="size-4" />
                  Copy link
                </>
              )}
            </button>
            <button
              onClick={downloadPng}
              disabled={downloading}
              className="flex items-center justify-center gap-2 rounded-lg border border-[#ff00ff]/40 bg-[#ff00ff]/10 px-4 py-3 text-sm font-semibold uppercase tracking-[0.12em] text-[#ff00ff] hover:bg-[#ff00ff]/20 transition-colors disabled:opacity-50"
            >
              <Download className="size-4" />
              {downloading ? "..." : "PNG"}
            </button>
          </div>

          {/* Social intents */}
          <div className="flex items-center justify-between gap-2">
            <a
              href={twitterUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs uppercase tracking-[0.15em] text-white/85 hover:bg-white/5 transition-colors"
            >
              <span>X / Twitter</span>
              <ExternalLink className="size-3 hidden sm:block" />
            </a>
            <a
              href={threadsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs uppercase tracking-[0.15em] text-white/85 hover:bg-white/5 transition-colors"
            >
              <span>Threads</span>
              <ExternalLink className="size-3 hidden sm:block" />
            </a>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs uppercase tracking-[0.15em] text-white/85 hover:bg-white/5 transition-colors"
            >
              <span>WhatsApp</span>
              <ExternalLink className="size-3 hidden sm:block" />
            </a>
          </div>

          {/* URL preview — shows the short URL once it's been minted. */}
          <div className="rounded-lg bg-black/50 border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-[0.2em] text-white/40 mb-1">URL</div>
            <div className="font-mono text-xs text-white/70 break-all">{copyUrl}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

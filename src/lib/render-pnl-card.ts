"use client";

// Client-side P&L card renderer. Stamps the dynamic text onto the static
// (browser-cached) holo template via <canvas> — no server round-trip, so the
// modal preview + download are effectively instant after the first load.
// The edge OG route is still used for social-crawler unfurls; this mirrors
// its layout via the shared helpers in ./share-card.

import {
  CARD_TEMPLATE_W,
  CARD_TEMPLATE_H,
  CARD_BOX,
  CARD_INK,
  CARD_INK_DIM,
  CARD_FONT,
  type CardFields,
} from "./share-card";

const TEMPLATE_SRC = "/share/bg-card.png";
const FONT_URL = "/fonts/Nintendo-DS-BIOS.ttf";
const FONT_FAMILY = "DSBIOSCanvas";

// Balanced default — crisp on phones/social, ~1/2 the bytes of 1080×1440.
export const CARD_OUT_W = 810;

let _tpl: Promise<HTMLImageElement> | null = null;
let _font: Promise<void> | null = null;

function loadTemplate(): Promise<HTMLImageElement> {
  if (_tpl) return _tpl;
  _tpl = new Promise((resolve, reject) => {
    const img = new Image();
    // Same-origin asset → canvas stays untainted, toBlob() works.
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = TEMPLATE_SRC;
  });
  return _tpl;
}

function loadFont(): Promise<void> {
  if (_font) return _font;
  _font = (async () => {
    if (typeof FontFace === "undefined") return;
    try {
      const ff = new FontFace(FONT_FAMILY, `url(${FONT_URL})`);
      await ff.load();
      (document as Document & { fonts: FontFaceSet }).fonts.add(ff);
    } catch {
      // Fall back to monospace if the pixel font fails to load.
    }
  })();
  return _font;
}

/** Pre-load template + font so the first render is instant. Fire-and-forget. */
export function warmPnlCard(): void {
  void loadTemplate();
  void loadFont();
}

type Line = { text: string; size: number; color: string };

/** Render the card into `canvas` at `outW` width (aspect locked to template). */
export async function renderPnlCard(
  canvas: HTMLCanvasElement,
  fields: CardFields,
  outW: number = CARD_OUT_W,
): Promise<void> {
  const [img] = await Promise.all([loadTemplate(), loadFont()]);
  const outH = Math.round((outW * CARD_TEMPLATE_H) / CARD_TEMPLATE_W);
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, outW, outH);
  ctx.drawImage(img, 0, 0, outW, outH);

  const bx = CARD_BOX.x0 * outW;
  const by = CARD_BOX.y0 * outH;
  const bw = (CARD_BOX.x1 - CARD_BOX.x0) * outW;
  const bh = (CARD_BOX.y1 - CARD_BOX.y0) * outH;
  const cx = bx + bw / 2;
  const maxW = bw * 0.9; // 5% padding each side

  const lines: Line[] = [
    { text: fields.move, size: Math.round(outW * CARD_FONT.mid), color: CARD_INK },
    { text: fields.pctText, size: Math.round(outW * CARD_FONT.big), color: fields.pctColor },
  ];
  if (fields.entryExit)
    lines.push({ text: fields.entryExit, size: Math.round(outW * CARD_FONT.sm), color: CARD_INK_DIM });
  lines.push({ text: fields.refLine, size: Math.round(outW * CARD_FONT.sm), color: CARD_INK });

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // Shrink any line that overflows the cream box width.
  for (const l of lines) {
    ctx.font = `${l.size}px "${FONT_FAMILY}", monospace`;
    while (l.size > 8 && ctx.measureText(l.text).width > maxW) {
      l.size -= 1;
      ctx.font = `${l.size}px "${FONT_FAMILY}", monospace`;
    }
  }

  const gap = bh * 0.05;
  let total =
    lines.reduce((sum, l) => sum + l.size, 0) + gap * (lines.length - 1);
  // If content still overflows box height, scale all font sizes down uniformly.
  if (total > bh) {
    const scale = bh / total;
    for (const l of lines) l.size = Math.max(6, Math.floor(l.size * scale));
    total = lines.reduce((sum, l) => sum + l.size, 0) + gap * (lines.length - 1);
  }
  let y = by + (bh - total) / 2;
  for (const l of lines) {
    ctx.font = `${l.size}px "${FONT_FAMILY}", monospace`;
    ctx.fillStyle = l.color;
    // Baseline ≈ top + cap height for this blocky pixel font.
    ctx.fillText(l.text, cx, y + l.size * 0.82);
    y += l.size + gap;
  }
}

/** Render off-screen and export as a PNG blob (for download). */
export async function pnlCardBlob(
  fields: CardFields,
  outW: number = CARD_OUT_W,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  await renderPnlCard(canvas, fields, outW);
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
      "image/png",
    ),
  );
}

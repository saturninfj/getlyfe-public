import type { Metadata } from "next";
import Image from "next/image";
import {
  DocBody,
  DocPageHeader,
  DocSection,
} from "@/components/docs/page-shell";
import { Callout } from "@/components/docs/callout";

export const metadata: Metadata = {
  title: "Brand kit — Docs",
  description:
    "Download get lyfe logos, color palette, typography, and usage guidelines. Press, partners, and integrations welcome.",
};

// One source of truth for asset rows. The page renders them with a
// preview, download link, and label.
type LogoAsset = {
  label: string;
  /** Background variant determines the preview tile's bg colour. */
  bg: "dark" | "light" | "tint";
  files: { label: string; href: string }[];
  /** Path of the preview image (PNG mint variant by default). */
  preview: string;
};

const LOGO_MARKS: LogoAsset[] = [
  {
    label: "Mark — Mint",
    bg: "dark",
    preview: "/brand/logo-mark-mint-512.png",
    files: [
      { label: "SVG", href: "/brand/logo-mark-mint.svg" },
      { label: "PNG 512", href: "/brand/logo-mark-mint-512.png" },
      { label: "PNG 1024", href: "/brand/logo-mark-mint-1024.png" },
      { label: "PNG 2048", href: "/brand/logo-mark-mint-2048.png" },
    ],
  },
  {
    label: "Mark — White",
    bg: "dark",
    preview: "/brand/logo-mark-white-512.png",
    files: [
      { label: "SVG", href: "/brand/logo-mark-white.svg" },
      { label: "PNG 512", href: "/brand/logo-mark-white-512.png" },
      { label: "PNG 1024", href: "/brand/logo-mark-white-1024.png" },
      { label: "PNG 2048", href: "/brand/logo-mark-white-2048.png" },
    ],
  },
  {
    label: "Mark — Black",
    bg: "light",
    preview: "/brand/logo-mark-black-512.png",
    files: [
      { label: "SVG", href: "/brand/logo-mark-black.svg" },
      { label: "PNG 512", href: "/brand/logo-mark-black-512.png" },
      { label: "PNG 1024", href: "/brand/logo-mark-black-1024.png" },
      { label: "PNG 2048", href: "/brand/logo-mark-black-2048.png" },
    ],
  },
];

const LOGO_WORDMARKS: LogoAsset[] = [
  {
    label: "Wordmark — Mint",
    bg: "dark",
    preview: "/brand/logo-wordmark-mint-1024.png",
    files: [
      { label: "SVG", href: "/brand/logo-wordmark-mint.svg" },
      { label: "PNG 1024", href: "/brand/logo-wordmark-mint-1024.png" },
      { label: "PNG 2048", href: "/brand/logo-wordmark-mint-2048.png" },
    ],
  },
  {
    label: "Wordmark — White",
    bg: "dark",
    preview: "/brand/logo-wordmark-white-1024.png",
    files: [
      { label: "SVG", href: "/brand/logo-wordmark-white.svg" },
      { label: "PNG 1024", href: "/brand/logo-wordmark-white-1024.png" },
      { label: "PNG 2048", href: "/brand/logo-wordmark-white-2048.png" },
    ],
  },
  {
    label: "Wordmark — Black",
    bg: "light",
    preview: "/brand/logo-wordmark-black-1024.png",
    files: [
      { label: "SVG", href: "/brand/logo-wordmark-black.svg" },
      { label: "PNG 1024", href: "/brand/logo-wordmark-black-1024.png" },
      { label: "PNG 2048", href: "/brand/logo-wordmark-black-2048.png" },
    ],
  },
  {
    label: "Wordmark Pixel — Mint",
    bg: "dark",
    preview: "/brand/logo-wordmark-pixel-mint-1024.png",
    files: [
      { label: "PNG 1024", href: "/brand/logo-wordmark-pixel-mint-1024.png" },
      { label: "PNG 2048", href: "/brand/logo-wordmark-pixel-mint-2048.png" },
    ],
  },
  {
    label: "Wordmark Pixel — White",
    bg: "dark",
    preview: "/brand/logo-wordmark-pixel-white-1024.png",
    files: [
      { label: "PNG 1024", href: "/brand/logo-wordmark-pixel-white-1024.png" },
      { label: "PNG 2048", href: "/brand/logo-wordmark-pixel-white-2048.png" },
    ],
  },
  {
    label: "Wordmark Pixel — Black",
    bg: "light",
    preview: "/brand/logo-wordmark-pixel-black-1024.png",
    files: [
      { label: "PNG 1024", href: "/brand/logo-wordmark-pixel-black-1024.png" },
      { label: "PNG 2048", href: "/brand/logo-wordmark-pixel-black-2048.png" },
    ],
  },
];

const COLORS = [
  { name: "Mint", hex: "#00ffa3", role: "Primary accent" },
  { name: "Mint Bright", hex: "#5cffc1", role: "Hover / highlight" },
  { name: "Mint Dim", hex: "#00cc82", role: "Pressed state" },
  { name: "Background", hex: "#0a0a0a", role: "Surface (Lite mode)" },
  { name: "Background Deep", hex: "#050505", role: "Surface (Pro mode)" },
  { name: "Foreground", hex: "#ffffff", role: "Primary text" },
  { name: "Text Dim", hex: "#c9c5be", role: "Secondary text" },
  { name: "Crimson", hex: "#ff5050", role: "Loss / destructive" },
];

function LogoCard({ asset }: { asset: LogoAsset }) {
  const tileBg =
    asset.bg === "dark"
      ? "bg-[#0a0a0a]"
      : asset.bg === "light"
        ? "bg-white"
        : "bg-[var(--mint)]/15";
  return (
    <div className="rounded-xl border border-border overflow-hidden bg-card/40">
      <div className={`${tileBg} flex items-center justify-center aspect-[16/9] p-8`}>
        <Image
          src={asset.preview}
          alt={asset.label}
          width={400}
          height={225}
          className="max-h-full w-auto object-contain"
          unoptimized
        />
      </div>
      <div className="p-4 space-y-2">
        <div className="text-sm font-semibold">{asset.label}</div>
        <div className="flex flex-wrap gap-2">
          {asset.files.map((f) => (
            <a
              key={f.href}
              href={f.href}
              download
              className="text-[10px] uppercase tracking-[0.15em] px-2.5 py-1 rounded-md border border-border hover:border-[var(--mint)]/40 hover:bg-[var(--mint)]/5 transition-colors"
            >
              {f.label}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

function ColorSwatch({
  name,
  hex,
  role,
}: {
  name: string;
  hex: string;
  role: string;
}) {
  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <div className="h-24" style={{ background: hex }} aria-hidden />
      <div className="p-4 space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">{name}</span>
          <code className="text-[10px] font-mono text-muted-foreground">
            {hex.toUpperCase()}
          </code>
        </div>
        <div className="text-xs text-muted-foreground">{role}</div>
      </div>
    </div>
  );
}

export default function BrandKitPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Brand kit"
        audience="Both"
        intro="Logos, colors, and typography. Use these for press, integrations, podcasts, or anywhere you reference get lyfe."
      />

      <div className="flex flex-wrap gap-3">
        <a
          href="/brand-kit.zip"
          download
          className="inline-flex items-center gap-2 rounded-md bg-[var(--mint)] text-[#0a0a0a] px-5 py-2.5 text-xs uppercase tracking-[0.15em] font-semibold hover:bg-[var(--mint)]/90 transition-colors"
        >
          Download brand-kit.zip
        </a>
        <span className="inline-flex items-center text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          ~210 KB · all SVGs + PNGs
        </span>
      </div>

      <DocSection title="Logo mark">
        <p>
          The mark is two stacked triangles in get lyfe&apos;s mint. The smaller
          back triangle (42% opacity) represents the foothills; the larger
          front peak is the summit. Use this when space is tight — favicons,
          social avatars, app icons.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mt-6">
          {LOGO_MARKS.map((a) => (
            <LogoCard key={a.label} asset={a} />
          ))}
        </div>
      </DocSection>

      <DocSection title="Wordmark">
        <p>
          Mark plus the &ldquo;get lyfe&rdquo; type set in Inter Black,
          letter-spacing −3.5%. Use this on websites, slides, marketing
          materials, and anywhere you have horizontal real estate.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mt-6">
          {LOGO_WORDMARKS.map((a) => (
            <LogoCard key={a.label} asset={a} />
          ))}
        </div>
      </DocSection>

      <DocSection title="Color palette">
        <p>
          Mint #00FFA3 is the only branded color. Everything else is dark
          surfaces and neutrals. Loss states use crimson — do not invent
          new accent colors.
        </p>
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 mt-6">
          {COLORS.map((c) => (
            <ColorSwatch key={c.hex} {...c} />
          ))}
        </div>
      </DocSection>

      <DocSection title="Typography">
        <p>Two type families. That&apos;s it.</p>
        <div className="grid gap-4 sm:grid-cols-2 mt-6">
          <div className="rounded-xl border border-border p-6 space-y-3">
            <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--mint)]">
              Primary
            </div>
            <div
              className="text-4xl font-extrabold tracking-tight"
              style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
            >
              Inter
            </div>
            <div className="text-sm text-muted-foreground">
              Headings, body, UI. Weights 400 / 600 / 800 / 900. Letter-spacing
              −1 to −4%. Available on Google Fonts.
            </div>
          </div>
          <div className="rounded-xl border border-border p-6 space-y-3">
            <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--mint)]">
              Mono
            </div>
            <div
              className="text-4xl font-bold tracking-tight"
              style={{ fontFamily: 'ui-monospace, "JetBrains Mono", monospace' }}
            >
              JetBrains Mono
            </div>
            <div className="text-sm text-muted-foreground">
              Code, numbers, eyebrow labels, addresses. Weights 400 / 700.
            </div>
          </div>
        </div>
      </DocSection>

      <DocSection title="Clear space">
        <p>
          Give the mark room to breathe. Minimum clear space around the logo
          is equal to the height of the front triangle. Never stack other
          elements (text, icons, badges) inside that buffer.
        </p>
      </DocSection>

      <DocSection title="Don&apos;ts">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--crimson)]">
          <li>Don&apos;t recolor the mark to anything outside this kit&apos;s palette.</li>
          <li>Don&apos;t rotate, skew, or distort the geometry.</li>
          <li>Don&apos;t add drop shadows or strokes around the triangles.</li>
          <li>Don&apos;t replace the wordmark&apos;s typeface (must be Inter).</li>
          <li>
            Don&apos;t place the mint mark on a busy background — use the
            white or black variant for high-contrast surfaces.
          </li>
        </ul>
      </DocSection>

      <Callout type="tip" title="Need something else?">
        Press kits, dark-mode lockups, animated logos for video — ping us in{" "}
        <a
          href="https://discord.gg/YwRhJtXESx"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--mint)] underline"
        >
          Discord
        </a>
        . We&apos;ll cut you a custom asset.
      </Callout>
    </DocBody>
  );
}

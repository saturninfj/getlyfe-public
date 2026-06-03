import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { SiteFooter } from "@/components/landing/site-footer";
import { PwaBootstrap } from "@/components/pwa-bootstrap";
import { ThemeProvider } from "@/components/theme-provider";

const satoshi = localFont({
  variable: "--font-display",
  src: [
    { path: "../../public/fonts/satoshi-400.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/satoshi-500.woff2", weight: "500", style: "normal" },
    { path: "../../public/fonts/satoshi-700.woff2", weight: "700", style: "normal" },
    { path: "../../public/fonts/satoshi-900.woff2", weight: "900", style: "normal" },
  ],
  display: "swap",
});
const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

/** Inlined here (not imported from a "use client" file) so the server
 *  renders it as a literal string into <head>. Keep in sync with
 *  STORAGE_KEY + DEFAULT_MODE in theme-provider.tsx. */
const NO_FLASH_SCRIPT = `(function(){try{var s=localStorage.getItem('getlyfe.mode');var m=(s==='pro'||s==='lite')?s:'lite';document.documentElement.setAttribute('data-mode',m);if(m==='pro')document.documentElement.classList.add('dark');else document.documentElement.classList.remove('dark');}catch(e){document.documentElement.setAttribute('data-mode','lite');}})();`;

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://getlyfe.xyz"),
  title: "get lyfe — Trade anything. Even your grandma can.",
  description:
    "Trade stocks, gold, crypto. Bet on whether BTC hits $100k or who wins the election. No ID, no middleman — just you and the market.",
  keywords: [
    "trade crypto",
    "perp trading",
    "prediction market",
    "no KYC trading",
    "Hyperliquid",
    "self custody",
    "BTC perp",
    "NVDA stock perp",
    "election betting",
  ],
  openGraph: {
    title: "get lyfe — Trade anything. Even your grandma can.",
    description:
      "Trade stocks, gold, crypto. Bet on whether BTC hits $100k or who wins the election. No ID, no middleman — just you and the market.",
    url: "https://getlyfe.xyz",
    siteName: "get lyfe",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    site: "@usegetlyfe",
    creator: "@usegetlyfe",
    title: "get lyfe — Trade anything. Even your grandma can.",
    description:
      "Trade stocks, gold, crypto. Bet on real events. No ID, no middleman.",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "get lyfe",
  },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      // Google picks the favicon for SERPs from a square icon that's a
      // multiple of 48px — 192 satisfies that; 16/32 are below the floor.
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  // Set NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION in Vercel to the token Google
  // Search Console gives for the HTML-tag method. Omitted when unset.
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

// Organization + WebSite structured data. Gives Google an explicit brand
// name, logo, and social profiles — helps it show the logo in search,
// associate the brand, and disambiguate "getlyfe" from other "lyfe" names.
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://getlyfe.xyz/#org",
      name: "get lyfe",
      alternateName: ["getlyfe", "getlyfe.xyz"],
      url: "https://getlyfe.xyz",
      logo: {
        "@type": "ImageObject",
        url: "https://getlyfe.xyz/icons/icon-512.png",
        width: 512,
        height: 512,
      },
      sameAs: [
        "https://x.com/usegetlyfe",
        "https://www.instagram.com/usegetlyfe",
        "https://youtube.com/@getlyfe_xyz",
        "https://discord.gg/YwRhJtXESx",
      ],
    },
    {
      "@type": "WebSite",
      "@id": "https://getlyfe.xyz/#website",
      name: "get lyfe",
      alternateName: "getlyfe",
      url: "https://getlyfe.xyz",
      publisher: { "@id": "https://getlyfe.xyz/#org" },
    },
  ],
};

export const viewport: Viewport = {
  themeColor: "#050505",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${satoshi.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Sets data-mode on <html> before React hydrates — prevents flash. */}
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
      </head>
      <body className="antialiased min-h-screen text-foreground relative flex flex-col">
        <ThemeProvider>
          <AppShell>
            <main className="container mx-auto px-4 py-6 flex-1 w-full">
              {children}
            </main>
            <SiteFooter />
            <PwaBootstrap />
          </AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}

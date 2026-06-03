import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Trade perp on Hyperliquid via get lyfe";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  const decoded = decodeURIComponent(symbol);
  const colonIdx = decoded.indexOf(":");
  const dex = colonIdx > 0 ? decoded.slice(0, colonIdx) : null;
  const sym = decoded.includes(":") ? decoded.split(":")[1] : decoded;
  const subtitle = dex ? `${dex}:${sym} perp` : `${sym} perp`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#050505",
          display: "flex",
          flexDirection: "column",
          padding: "72px",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <img
            src="https://getlyfe.xyz/brand/logo-wordmark-mint-1024.png"
            alt="get lyfe"
            style={{ height: "44px" }}
          />
          <div style={{ display: "flex", fontSize: "22px", color: "#888", letterSpacing: "0.05em", textTransform: "uppercase" }}>
            · {subtitle}
          </div>
        </div>

        <div style={{ display: "flex", flex: 1 }} />

        <div style={{ display: "flex", fontSize: "200px", fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1, color: "#ffffff" }}>
          {sym}
        </div>

        <div style={{ display: "flex", fontSize: "36px", color: "#a0a0a0", marginTop: "16px", letterSpacing: "-0.01em" }}>
          Trade {sym} perp · Hyperliquid · No KYC
        </div>

        <div style={{ display: "flex", fontSize: "22px", color: "#00ffa3", fontWeight: 600, marginTop: "24px" }}>
          getlyfe.xyz/perps/{sym}
        </div>
      </div>
    ),
    { ...size }
  );
}

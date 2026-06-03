import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "get lyfe — Trade anything. Even your grandma can.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#050505",
          display: "flex",
          flexDirection: "column",
          padding: "80px",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            marginBottom: "auto",
          }}
        >
          {/* Real wordmark from /public/brand/. Absolute URL so satori
              fetches the same asset regardless of which Vercel deploy
              URL is rendering the OG. */}
          <img
            src="https://getlyfe.xyz/brand/logo-wordmark-mint-1024.png"
            alt="get lyfe"
            style={{ height: "56px" }}
          />
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
            marginTop: "auto",
          }}
        >
          <div
            style={{
              fontSize: "84px",
              fontWeight: 700,
              letterSpacing: "-0.03em",
              lineHeight: 1.05,
              maxWidth: "900px",
            }}
          >
            Trade anything. Even your grandma can.
          </div>
          <div
            style={{
              fontSize: "28px",
              color: "#a0a0a0",
              maxWidth: "900px",
              lineHeight: 1.3,
            }}
          >
            Stocks, gold, crypto. Bet on whether BTC hits $100k or who wins
            the election. No ID, no middleman.
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              marginTop: "16px",
              fontSize: "22px",
              color: "#00ffa3",
              fontWeight: 600,
            }}
          >
            getlyfe.xyz
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}

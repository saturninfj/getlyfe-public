import { ImageResponse } from "next/og";
import { fetchMarketViews } from "@/lib/hl-api";

export const runtime = "edge";
export const alt = "Prediction market on Hyperliquid via get lyfe";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function expiryLabel(d: Date | undefined): string {
  if (!d) return "";
  const diffMs = d.getTime() - Date.now();
  if (diffMs <= 0) return "Settled";
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 24) return `Resolves in ${hours}h`;
  const days = Math.floor(hours / 24);
  return `Resolves in ${days}d`;
}

export default async function Image({
  params,
}: {
  params: Promise<{ outcome: string }>;
}) {
  const { outcome: outcomeStr } = await params;
  const outcomeId = Number(outcomeStr);

  let question = "Prediction market";
  let underlying = "";
  let period = "";
  let expiry: Date | undefined;

  if (Number.isFinite(outcomeId)) {
    try {
      const views = await fetchMarketViews();
      const view = views.find((v) =>
        v.outcomes.some((o) => o.outcome === outcomeId) ||
        (v.fallbackOutcome && v.fallbackOutcome.outcome === outcomeId)
      );
      if (view) {
        const matched =
          view.outcomes.find((o) => o.outcome === outcomeId) ||
          (view.fallbackOutcome?.outcome === outcomeId ? view.fallbackOutcome : null);
        if (view.kind === "binary") {
          if (
            view.spec.class === "priceBinary" &&
            view.spec.underlying &&
            view.spec.targetPrice
          ) {
            question = `Will ${view.spec.underlying} settle at or above $${view.spec.targetPrice.toLocaleString()}?`;
          } else {
            question = view.name;
          }
        } else if (matched) {
          question = `${view.name} — ${matched.label}`;
        } else {
          question = view.name;
        }
        underlying = view.spec.underlying ?? "";
        period = view.spec.period ?? "";
        expiry = view.spec.expiryDate;
      }
    } catch {
      // Best-effort.
    }
  }

  const expLabel = expiryLabel(expiry);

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
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            marginBottom: "auto",
          }}
        >
          <img
            src="https://getlyfe.xyz/brand/logo-wordmark-mint-1024.png"
            alt="get lyfe"
            style={{ height: "44px" }}
          />
          <div
            style={{
              marginLeft: "auto",
              fontSize: "20px",
              color: "#888",
              fontWeight: 500,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            Prediction market
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
            marginTop: "auto",
          }}
        >
          <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            {underlying && (
              <div
                style={{
                  padding: "6px 14px",
                  borderRadius: "8px",
                  background: "rgba(0,255,163,0.12)",
                  border: "1px solid rgba(0,255,163,0.4)",
                  color: "#00ffa3",
                  fontSize: "22px",
                  fontWeight: 700,
                  letterSpacing: "0.04em",
                }}
              >
                {underlying}
              </div>
            )}
            {period && (
              <div
                style={{
                  padding: "6px 14px",
                  borderRadius: "8px",
                  border: "1px solid #333",
                  color: "#a0a0a0",
                  fontSize: "20px",
                  fontWeight: 600,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                {period}
              </div>
            )}
          </div>

          <div
            style={{
              fontSize: question.length > 80 ? "56px" : "72px",
              fontWeight: 700,
              letterSpacing: "-0.025em",
              lineHeight: 1.05,
              maxWidth: "1050px",
            }}
          >
            {question}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "32px",
              marginTop: "16px",
              fontSize: "22px",
              color: "#a0a0a0",
            }}
          >
            {expLabel && (
              <div style={{ color: "#ff9966", fontWeight: 600 }}>{expLabel}</div>
            )}
            <div style={{ marginLeft: "auto", color: "#00ffa3", fontWeight: 600 }}>
              getlyfe.xyz/markets
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}

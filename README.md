# Getlyfe — AI-Powered Trading & Prediction Market Platform

> Trade perpetuals and prediction markets on Hyperliquid — powered by AI signals.

**Live:** [getlyfe.xyz](https://getlyfe.xyz)

---

## What is Getlyfe?

Getlyfe is a retail trading platform built on [Hyperliquid](https://hyperliquid.xyz), combining:

- **Perp trading** — US stock perpetuals and crypto perps via Hyperliquid
- **Prediction markets** — binary outcome markets on crypto, macro, and real-world events
- **AI signals** — Hidden Markov Model regime detection + multi-layer screener for US semi/tech stocks
- **Real-time dashboard** — live portfolio, positions, signal strength, smart money flow

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js 15, Tailwind v4, Framer Motion |
| Chain | Hyperliquid (EVM + L1 API) |
| Auth | Encrypted localStorage (WebCrypto AES-GCM + PBKDF2) |
| State | Vercel KV (Upstash) |
| Monitoring | Sentry |
| Testing | Playwright (E2E) |
| AI signals | Python — HMM, yfinance, Grok API |

---

## Key Features

### Perp Trading
- Long/short US stock perps (NVDA, TSLA, AMD, MRVL, etc.)
- Leveraged positions up to 5x
- Real-time P&L with shareable cards

### Prediction Markets
- Create or trade binary outcome markets
- LP positions with liquidity provision
- Market resolution via oracle

### AI Signal Dashboard
- **HMM Regime Detection** — 5-state market regime (BULL → BEAR) trained on SPY 730-day hourly data
- **Volume Profile** — POC, VAH, VAL for institutional price level analysis
- **Options Flow** — smart money signal from unusual options activity
- **Semi Supply Chain Screener** — covers 84 US semiconductor and tech stocks

### Wallet Security
- Keys never leave the browser — WebCrypto AES-GCM + PBKDF2 (250k iterations)
- Agent wallet pattern for on-chain execution

---

## Project Structure

```
src/
├── app/
│   ├── (trade)/        # Perp trading UI
│   ├── markets/        # Prediction market UI
│   ├── portfolio/      # Portfolio dashboard
│   └── api/            # Next.js API routes
├── components/         # Reusable UI components
└── lib/
    ├── hl-client.ts    # Hyperliquid SDK wrapper
    ├── key-storage.ts  # Encrypted credential storage
    └── kv.ts           # Vercel KV helpers
```

---

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Required env vars: `KV_REST_API_URL`, `KV_REST_API_TOKEN`, `NEXT_PUBLIC_HL_NETWORK`

---

## License

MIT

Built by [@saturninfj](https://github.com/saturninfj) · [getlyfe.xyz](https://getlyfe.xyz)

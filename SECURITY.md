# Getlyfe Security Posture

Snapshot as of `2026-05-04`. Updated as code changes.

## Threat model summary

Getlyfe is a non-custodial frontend for Hyperliquid. We never hold user funds.
Three asset classes need protection:

1. **Main wallet private key** — never touched. RainbowKit / wagmi handles
   sigs in the user's wallet (MetaMask / Rabby / etc).
2. **Agent wallet private key** — generated client-side, stored in
   `localStorage`, sent to our backend per-order so we can sign on the user's
   behalf without a per-trade popup.
3. **HL exchange auth** — EIP-712 typed data signed by main wallet for
   `approveAgent` / `approveBuilderFee`; signed by agent key for `order`.

## Agent key handling

| Layer | Implementation | Risk | Status |
|---|---|---|---|
| Generation | `viem` `generatePrivateKey()` (CSPRNG) in browser | low | ✓ |
| At rest | `localStorage` plaintext under `getlyfe.agent.v1.<address>` | **medium** — any script with same-origin access (XSS, malicious extension) can exfiltrate | mitigated by CSP, see below |
| In transit | HTTPS POST body to `/api/order`, `/api/perp-order` | low — TLS, no third-party hop | ✓ |
| Server-side | Read once, signed once, never persisted, never logged | low | ✓ — `viem` signing is in-memory only; `console.warn` only emits error messages, not keys |
| Vercel logs | Edge logs do not capture POST request bodies by default | low | ✓ |

**Mitigations:**
- Strict Content-Security-Policy in `next.config.ts` blocks inline scripts and
  third-party origins not in our allowlist (Hyperliquid API, RainbowKit
  WalletConnect bridge, fonts).
- Agent key has trading rights only — **cannot withdraw funds**. Worst-case
  exfiltration: attacker can place trades, not drain balance.
- User can revoke agent any time via Settings → Reset agent (clears
  `localStorage` entry).

## EIP-712 approval flows

Two main-wallet-signed actions:

**`approveAgent`** — authorizes our agent to trade.
- Domain: `HyperliquidSignTransaction` v1, chainId 42161 (Arbitrum), zero verifying-contract
- Nonce: `Date.now()` millisecond timestamp, unique per call
- Replay risk: low; HL clearinghouse invalidates duplicate nonces

**`approveBuilderFee`** — authorizes Getlyfe builder address to collect fee
on user's trades.
- Same domain; `maxFeeRate` is human-readable percent string (`"0.05%"`)
- We request `0.05%` while charging `0.02%` (3× headroom)
- User can revoke any time at `app.hyperliquid.xyz/builders`

Both action payloads are forwarded via `/api/approve-agent` and
`/api/approve-builder-fee` to `https://api.hyperliquid.xyz/exchange`. The
server adds no fields — what the user signed is what HL receives.

## XSS / CSRF / wallet phishing

- **CSP**: enforced via Next.js config. No inline scripts, no third-party
  scripts outside `https://api.hyperliquid.xyz`, fonts.googleapis.com,
  WalletConnect domains.
- **CSRF**: not applicable; we do not use cookie-based session auth. Every
  order POST contains an explicit signature payload from the user's
  in-browser agent key. No implicit credentials.
- **Wallet phishing**: domain ownership matters. Until Getlyfe controls a
  custom apex domain (e.g. `getlyfe.fi`), users on Vercel preview URLs are
  exposed to typosquat risk. Recommend Gin acquire and pin the canonical
  domain ASAP.

## Builder fee enforcement

- Server attaches `builder.b` + `builder.f` to every order action when
  `BUILDER_ADDRESS` and `BUILDER_FEE_TENTHS_BPS` env vars are set on Vercel.
- Client cannot suppress the fee — server ignores any client-provided
  builder field.
- If user has not run `approveBuilderFee`, HL clearinghouse rejects the order
  with an error message that surfaces in the trade panel. Settings step 03
  drives the user to authorize.
- Daily settled fees are auditable via
  `https://stats-data.hyperliquid.xyz/Mainnet/builder_fills/<addr>/<YYYYMMDD>.csv.lz4`.

## Network surface

- `/api/order` — POST, accepts `{ privateKey, accountAddress, asset, isBuy, size, limitPx }`. Server signs + forwards to HL.
- `/api/perp-order` — POST, additionally takes `coin`, `isBuilder`, `leverage`, `marginMode`. Server resolves asset id, calls `updateLeverage`, signs + forwards.
- `/api/approve-agent`, `/api/approve-builder-fee` — POST, server is a thin forwarder of pre-signed actions.
- `/api/screener` — GET, public, no auth, no key handling.
- `/api/perp-order` and `/api/order` use `runtime: nodejs` so signing has access to native crypto.

No endpoints accept GET parameters that mutate state. No endpoints set
cookies. No endpoints accept user input for SQL-style queries (no DB).

## Known gaps / TODO

- [ ] Custom domain to reduce phishing surface
- [ ] Rate limit on `/api/order` to prevent abuse from a single IP
- [ ] Move agent key to encrypted IndexedDB (currently `localStorage`
      plaintext) — would require user password on every load; UX trade-off
- [ ] Add `Subresource-Integrity` hashes for any non-self-hosted scripts
      (currently none, but for future analytics / chart lib upgrades)
- [ ] Service worker scope review — make sure SW does not cache POST request
      bodies that contain agent keys (currently it doesn't intercept POST)

## Reporting issues

Email `saturn@infjcrypto.com` or open an issue at
`github.com/saturninfj/getlyfe`. Critical reports get a same-day reply.

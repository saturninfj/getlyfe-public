"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount, useReadContract, useWriteContract, useSwitchChain, useWaitForTransactionReceipt, useSignTypedData } from "wagmi";
import { useFundWallet } from "@privy-io/react-auth";
import { useSmartWallets } from "@privy-io/react-auth/smart-wallets";
import { arbitrum } from "viem/chains";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { USING_PRIVY } from "@/lib/auth-mode";
import { useHlAgent } from "@/lib/use-hl-agent";
import {
  ARBITRUM_CHAIN_ID,
  HL_BRIDGE,
  USDC_ABI,
  USDC_ARBITRUM,
  USDC_DECIMALS,
  USDC_EIP712_DOMAIN,
  TRANSFER_WITH_AUTH_TYPES,
  fromUsdcUnits,
  toUsdcUnits,
} from "@/lib/hl-bridge";
import { fetchSpotState } from "@/lib/hl-api";
import { encodeFunctionData } from "viem";

// Trade.xyz-style deposit flow:
//   1. Read user's Arbitrum USDC balance
//   2. Read HL clearinghouse USDC (the "withdrawable")
//   3. Input amount + Deposit button → ERC20 transfer to bridge
//   4. Poll HL clearinghouse until balance increases → done

const POLL_MS = 3000;
const MAX_POLLS = 30; // ~90s

export function DepositClient() {
  const { isConnected: eoaConnected, chain } = useAccount();
  const { switchChain, isPending: switching } = useSwitchChain();
  // HL identity = EOA address (HL recovers signer via ecrecover, not 1271).
  // Smart wallet integration disabled for HL flow — funds bridged from EOA so
  // that HL clearinghouse account matches the address that signs HL actions.
  const { address, isConnected: hlConnected } = useHlAgent();
  const isConnected = eoaConnected || hlConnected;
  const onArbitrum = chain?.id === ARBITRUM_CHAIN_ID;
  const fundHook = useSafeFundWallet();

  // Arbitrum USDC balance at the effective address (smart wallet or EOA).
  // Always pollable regardless of user's current chain.
  const usdcBalance = useReadContract({
    address: USDC_ARBITRUM,
    abi: USDC_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: ARBITRUM_CHAIN_ID,
    query: { enabled: !!address, refetchInterval: 5000 },
  });
  const arbBalance = usdcBalance.data ? fromUsdcUnits(usdcBalance.data as bigint) : 0;

  // 2) HL clearinghouse balance (poll for increase after deposit)
  const [hlBalance, setHlBalance] = useState<number | null>(null);
  const [pollingDeposit, setPollingDeposit] = useState(false);
  const [pollProgress, setPollProgress] = useState(0);

  useEffect(() => {
    if (!address) return;
    let alive = true;
    async function load() {
      try {
        const spot = await fetchSpotState(address as string);
        const usdc = spot.balances.find((b) => b.coin === "USDC");
        if (alive) setHlBalance(usdc ? Number(usdc.total) : 0);
      } catch {}
    }
    load();
    const t = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  // Deposit transaction — user signs USDC.transfer to HL bridge on Arbitrum.
  // HL bridge listens for inbound transfers and auto-credits the sender's
  // clearinghouse account.
  const { writeContract, data: txHash, isPending: txSubmitting, error: writeError, reset } = useWriteContract();
  const { isLoading: confirming, isSuccess: confirmed } = useWaitForTransactionReceipt({
    hash: txHash,
    chainId: ARBITRUM_CHAIN_ID,
  });

  // Gasless deposit (Privy mode only): EOA signs EIP-3009 TransferWithAuthorization
  // off-chain (no gas), smart wallet relays the call via Pimlico paymaster (sponsored).
  // USDC moves FROM EOA → HL bridge so HL credits EOA (preserves HL identity = EOA).
  const { signTypedDataAsync } = useSignTypedData();
  const smartWallets = useSafeSmartWallets();
  const [gaslessSubmitting, setGaslessSubmitting] = useState(false);
  const [gaslessTxHash, setGaslessTxHash] = useState<`0x${string}` | undefined>();
  const [gaslessError, setGaslessError] = useState<string | null>(null);
  const { isLoading: gaslessConfirming, isSuccess: gaslessConfirmed } = useWaitForTransactionReceipt({
    hash: gaslessTxHash,
    chainId: ARBITRUM_CHAIN_ID,
  });
  const canGasless = USING_PRIVY && smartWallets.available && !!address;

  const [amount, setAmount] = useState("10");
  const amountNum = Number(amount) || 0;
  const [snapshotBefore, setSnapshotBefore] = useState<number | null>(null);
  const [bridged, setBridged] = useState(false);

  // After tx confirms (either path): take snapshot, start polling HL
  useEffect(() => {
    if (!(confirmed || gaslessConfirmed) || pollingDeposit) return;
    setSnapshotBefore(hlBalance ?? 0);
    setPollingDeposit(true);
    setPollProgress(0);
  }, [confirmed, gaslessConfirmed, pollingDeposit, hlBalance]);

  // Poll loop
  useEffect(() => {
    if (!pollingDeposit || snapshotBefore === null) return;
    let count = 0;
    const t = setInterval(() => {
      count++;
      setPollProgress(count);
      if (hlBalance !== null && hlBalance > snapshotBefore + 0.001) {
        setPollingDeposit(false);
        setBridged(true);
        clearInterval(t);
      } else if (count >= MAX_POLLS) {
        setPollingDeposit(false);
        clearInterval(t);
      }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [pollingDeposit, snapshotBefore, hlBalance]);

  async function handleDeposit(overrideAmount?: number) {
    const amt = overrideAmount ?? amountNum;
    if (!amt || amt < 5) return;
    if (amt > arbBalance) return;
    setBridged(false);
    setSnapshotBefore(null);
    setGaslessError(null);

    // Privy + smart wallet available → gasless path via EIP-3009.
    if (canGasless) {
      await handleDepositGasless(amt);
      return;
    }

    // Fallback: EOA pays gas itself.
    writeContract({
      address: USDC_ARBITRUM,
      abi: USDC_ABI,
      functionName: "transfer",
      args: [HL_BRIDGE, toUsdcUnits(amt)],
      chainId: ARBITRUM_CHAIN_ID,
    });
  }

  async function handleDepositGasless(amt: number) {
    if (!address) return;
    setGaslessSubmitting(true);
    setGaslessError(null);
    setGaslessTxHash(undefined);
    try {
      // Random 32-byte nonce for EIP-3009 (must be unique per from-address)
      const nonceBytes = crypto.getRandomValues(new Uint8Array(32));
      const nonceHex = ("0x" + Array.from(nonceBytes, (b) =>
        b.toString(16).padStart(2, "0")
      ).join("")) as `0x${string}`;
      const validBefore = BigInt(Math.floor(Date.now() / 1000) + 3600); // 1h window
      const value = toUsdcUnits(amt);

      // 1) EOA signs auth off-chain
      const signature = await signTypedDataAsync({
        domain: USDC_EIP712_DOMAIN,
        types: TRANSFER_WITH_AUTH_TYPES,
        primaryType: "TransferWithAuthorization",
        message: {
          from: address as `0x${string}`,
          to: HL_BRIDGE,
          value,
          validAfter: BigInt(0),
          validBefore,
          nonce: nonceHex,
        },
      });

      const sig = signature.startsWith("0x") ? signature.slice(2) : signature;
      const r = ("0x" + sig.slice(0, 64)) as `0x${string}`;
      const s = ("0x" + sig.slice(64, 128)) as `0x${string}`;
      const v = parseInt(sig.slice(128, 130), 16);

      // 2) Smart wallet relays — gas sponsored by Pimlico paymaster.
      const callData = encodeFunctionData({
        abi: USDC_ABI,
        functionName: "transferWithAuthorization",
        args: [
          address as `0x${string}`,
          HL_BRIDGE,
          value,
          BigInt(0),
          validBefore,
          nonceHex,
          v,
          r,
          s,
        ],
      });

      // Privy smart wallet client.sendTransaction accepts either viem's
      // SendTransactionParameters ({to,data,value}) OR ERC-4337
      // SendUserOperationParameters ({calls:[]}). We use calls[] form for
      // explicitness. Pass showWalletUIs:false to skip Privy's second confirm
      // modal (user already authorized via EIP-3009 sign above).
      const sendTx = (
        smartWallets.client as unknown as {
          sendTransaction: (
            input: {
              calls: Array<{ to: `0x${string}`; data: `0x${string}`; value?: bigint }>;
            },
            options?: { uiOptions?: { showWalletUIs?: boolean } }
          ) => Promise<`0x${string}`>;
        }
      ).sendTransaction;
      const txH = await sendTx(
        { calls: [{ to: USDC_ARBITRUM, data: callData, value: BigInt(0) }] },
        { uiOptions: { showWalletUIs: false } }
      );
      setGaslessTxHash(txH as `0x${string}`);
    } catch (e) {
      setGaslessError((e as Error).message || String(e));
    } finally {
      setGaslessSubmitting(false);
    }
  }

  function handleReset() {
    reset();
    setBridged(false);
    setSnapshotBefore(null);
    setPollingDeposit(false);
    setPollProgress(0);
    setGaslessTxHash(undefined);
    setGaslessError(null);
  }

  // ---- Render ----

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
          Deposit USDC
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Send USDC (Arbitrum) to your address below, then bridge to Hyperliquid.
          Min $5. Settles in ~5–30 sec.
        </p>
      </div>

      {!isConnected ? (
        <div className="term-card rounded-md p-8 text-center space-y-3">
          <div className="text-base text-muted-foreground">
            {USING_PRIVY ? "Login to deposit." : "Connect your wallet to deposit."}
          </div>
          {!USING_PRIVY && (
            <Link
              href="/settings"
              className="inline-block btn-mint rounded-md px-5 py-2 text-xs uppercase tracking-[0.2em]"
            >
              Connect wallet
            </Link>
          )}
        </div>
      ) : (
        <>
          {/* Receive address (always shown, independent of current chain) */}
          {address && (
            <ReceiveAddressCard
              address={address}
              arbBalance={arbBalance}
              loading={usdcBalance.isLoading}
            />
          )}

          {!onArbitrum && (
            <div className="term-card rounded-md p-4 flex items-center justify-between flex-wrap gap-3">
              <div className="text-xs">
                <span className="text-[var(--mint)] font-semibold">
                  Switch to Arbitrum One
                </span>
                <span className="text-muted-foreground"> to bridge.</span>
              </div>
              <button
                onClick={() => switchChain({ chainId: ARBITRUM_CHAIN_ID })}
                disabled={switching}
                className="btn-mint rounded-md px-4 py-1.5 text-[10px] uppercase tracking-[0.2em] disabled:opacity-50"
              >
                {switching ? "Switching…" : "Switch chain"}
              </button>
            </div>
          )}

          {onArbitrum && (
        <>
          {/* Balances */}
          <div className="grid grid-cols-2 gap-3">
            <BalanceCard
              label="Arbitrum USDC"
              hint="your wallet"
              value={arbBalance}
              loading={usdcBalance.isLoading}
            />
            <BalanceCard
              label="HL USDC"
              hint="ready to trade"
              value={hlBalance ?? 0}
              loading={hlBalance === null}
              accent
            />
          </div>

          {/* Privy onramp CTA — only when arb balance < $5 and Privy mode active */}
          {USING_PRIVY && arbBalance < 5 && address && (
            <div className="term-card rounded-md p-4 border-[var(--mint)]/30 bg-[var(--mint)]/5 space-y-2">
              <div className="text-xs">
                <span className="text-[var(--mint)] font-semibold">No USDC on Arbitrum yet?</span>
                <span className="text-muted-foreground"> Buy with card via Coinbase Pay.</span>
              </div>
              <button
                onClick={() =>
                  fundHook.fundWallet({
                    address,
                    options: {
                      chain: arbitrum,
                      asset: "USDC",
                      amount: "20",
                    },
                  })
                }
                disabled={!fundHook.available}
                className="btn-mint rounded-md px-4 py-2 text-[10px] uppercase tracking-[0.2em] disabled:opacity-50"
              >
                {fundHook.available ? "Buy USDC" : "Onramp not configured"}
              </button>
            </div>
          )}

          {/* Form */}
          <div className="term-card rounded-md p-5 space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                <span>Amount · USDC</span>
                <button
                  onClick={() => setAmount(arbBalance.toFixed(USDC_DECIMALS))}
                  className="text-[var(--mint)] hover:underline"
                  disabled={!arbBalance}
                >
                  Max {arbBalance.toFixed(2)}
                </button>
              </div>
              <Input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono text-2xl text-center h-14 bg-background border-border"
                placeholder="10.00"
              />
              <div className="flex gap-1.5">
                {[10, 50, 100, 500, 1000].map((v) => (
                  <button
                    key={v}
                    onClick={() => setAmount(String(v))}
                    disabled={v > arbBalance}
                    className="flex-1 rounded border border-border bg-background py-1 text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground hover:border-foreground/30 transition disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {amountNum > 0 && amountNum < 5 && (
              <div className="text-[11px] text-[var(--crimson)]">
                Minimum deposit is $5.
              </div>
            )}
            {amountNum > arbBalance && arbBalance > 0 && (
              <div className="text-[11px] text-[var(--crimson)]">
                Exceeds wallet balance ({arbBalance.toFixed(2)} USDC).
              </div>
            )}

            <button
              onClick={() => handleDeposit()}
              disabled={
                !amountNum ||
                amountNum < 5 ||
                amountNum > arbBalance ||
                txSubmitting ||
                confirming ||
                pollingDeposit ||
                gaslessSubmitting ||
                gaslessConfirming
              }
              className="btn-mint w-full rounded-md py-3.5 text-sm uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {gaslessSubmitting
                ? "Sign authorization…"
                : gaslessConfirming
                  ? "Relaying via Pimlico…"
                  : txSubmitting
                    ? "Confirm in wallet…"
                    : confirming
                      ? "Confirming on Arbitrum…"
                      : pollingDeposit
                        ? `Bridging to HL… ${pollProgress}/${MAX_POLLS}`
                        : `Deposit ${amountNum || "—"} USDC${canGasless ? " (gasless)" : ""}`}
            </button>

            {(writeError || gaslessError) && (
              <div className="text-xs font-mono p-2 rounded bg-[var(--crimson)]/10 text-[var(--crimson)] break-all">
                {(writeError?.message || gaslessError || "").slice(0, 200)}
              </div>
            )}

            {bridged && (
              <div className="space-y-2">
                <div className="text-xs font-mono p-3 rounded bg-[var(--mint)]/10 text-[var(--mint)]">
                  ✓ Bridged. New HL balance: ${hlBalance?.toFixed(2)}
                </div>
                <div className="flex gap-2">
                  <Link
                    href="/perps"
                    className="flex-1 rounded-md border border-[var(--mint)]/30 bg-[var(--mint)]/5 py-2 text-center text-[10px] uppercase tracking-[0.2em] text-[var(--mint)] hover:bg-[var(--mint)]/10 transition"
                  >
                    Trade perps
                  </Link>
                  <Link
                    href="/markets"
                    className="flex-1 rounded-md border border-[var(--mint)]/30 bg-[var(--mint)]/5 py-2 text-center text-[10px] uppercase tracking-[0.2em] text-[var(--mint)] hover:bg-[var(--mint)]/10 transition"
                  >
                    Trade outcomes
                  </Link>
                  <button
                    onClick={handleReset}
                    className="flex-1 rounded-md border border-border py-2 text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-foreground transition"
                  >
                    Deposit more
                  </button>
                </div>
              </div>
            )}
          </div>

          <details className="text-[11px] text-muted-foreground/80">
            <summary className="cursor-pointer hover:text-foreground">
              How does this work?
            </summary>
            <div className="mt-2 space-y-1.5 leading-relaxed pl-2 border-l border-border">
              <p>
                Hyperliquid runs on its own L1, separate from Arbitrum. To trade,
                your USDC must live in HL clearinghouse, not in your Arbitrum wallet.
              </p>
              <p>
                This page transfers your Arbitrum USDC to the HL bridge contract
                (<span className="font-mono">{HL_BRIDGE.slice(0, 10)}…</span>).
                The HL listener auto-credits your account based on sender address.
              </p>
              <p>
                Withdrawal goes the other direction — see /withdraw.
              </p>
            </div>
          </details>
            </>
          )}
        </>
      )}
    </div>
  );
}

// Safely use Privy's useFundWallet without crashing in non-Privy mode.
type FundWalletArgs = Parameters<ReturnType<typeof useFundWallet>["fundWallet"]>[0];

function useSafeFundWallet() {
  if (!USING_PRIVY) {
    return {
      available: false,
      fundWallet: async (_args: FundWalletArgs) => {},
    };
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { fundWallet } = useFundWallet();
  return { available: true, fundWallet };
}

// Same pattern for useSmartWallets — only call hook when in Privy mode.
function useSafeSmartWallets() {
  if (!USING_PRIVY) {
    return { available: false, client: null as unknown as ReturnType<typeof useSmartWallets>["client"] };
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { client } = useSmartWallets();
  return { available: !!client, client };
}

function ReceiveAddressCard({
  address,
  arbBalance,
  loading,
}: {
  address: string;
  arbBalance: number;
  loading: boolean;
}) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(address).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }
  const hasBalance = arbBalance > 0.01;

  return (
    <div className="term-card rounded-md p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold">Your USDC deposit address</h3>
        <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
          Send USDC on{" "}
          <span className="text-[var(--mint)] font-semibold">Arbitrum One</span>{" "}
          from any wallet or CEX (Binance, Coinbase, Bybit). After it arrives,
          bridge to HL with one click.
        </p>
      </div>

      <div className="grid sm:grid-cols-[auto_1fr] gap-4 items-start">
        <div className="rounded-md bg-white p-2 w-fit">
          <QRCodeSVG
            value={address}
            size={120}
            bgColor="#ffffff"
            fgColor="#050505"
            level="M"
            marginSize={0}
          />
        </div>
        <div className="space-y-2 min-w-0">
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Address
          </div>
          <div className="font-mono text-xs break-all leading-relaxed bg-background/50 border border-border rounded p-2.5">
            {address}
          </div>
          <button
            onClick={copy}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground hover:border-[var(--mint)]/40 transition"
          >
            {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
            {copied ? "Copied" : "Copy address"}
          </button>
        </div>
      </div>

      {/* Live balance status */}
      <div
        className={`rounded-md border p-3 text-xs ${
          hasBalance
            ? "border-[var(--mint)]/40 bg-[var(--mint)]/10"
            : "border-border bg-background/40"
        }`}
      >
        {hasBalance ? (
          <span>
            <span className="text-[var(--mint)] font-semibold">
              ${arbBalance.toFixed(2)} USDC
            </span>
            <span className="text-muted-foreground"> received — ready to bridge below ↓</span>
          </span>
        ) : (
          <span className="text-muted-foreground">
            {loading
              ? "Checking balance…"
              : "Waiting for incoming USDC. Auto-detect on arrival (~5s polling)."}
          </span>
        )}
      </div>
    </div>
  );
}

function BalanceCard({
  label,
  hint,
  value,
  loading,
  accent,
}: {
  label: string;
  hint: string;
  value: number;
  loading: boolean;
  accent?: boolean;
}) {
  return (
    <div
      className={`term-card rounded-md p-4 space-y-1 ${accent ? "border-[var(--mint)]/30" : ""}`}
    >
      <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </div>
      <div className={`font-mono text-xl tabular-nums ${accent ? "text-[var(--mint)]" : "text-foreground"}`}>
        {loading ? "…" : `$${value.toFixed(2)}`}
      </div>
      <div className="text-[9px] text-muted-foreground/70">{hint}</div>
    </div>
  );
}

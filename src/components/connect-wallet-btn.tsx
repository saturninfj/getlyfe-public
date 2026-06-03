"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import { usePrivy } from "@privy-io/react-auth";
import { USING_PRIVY } from "@/lib/auth-mode";
import { clearAllAgents } from "@/lib/hl-agent";

// Compact mint-styled connect button. Renders the right control depending on
// the active auth stack (Privy when env var set, RainbowKit otherwise).

export function ConnectWalletBtn() {
  if (USING_PRIVY) return <PrivyConnect />;
  return <RainbowConnect />;
}

function PrivyConnect() {
  const { ready, authenticated, user, login, logout } = usePrivy();
  if (!ready) {
    return (
      <div
        className="opacity-0 pointer-events-none select-none"
        aria-hidden
      >
        <button className="btn-mint rounded-md px-4 py-1.5 text-[10px] uppercase tracking-[0.15em]">
          Login
        </button>
      </div>
    );
  }
  if (!authenticated) {
    return (
      <button
        onClick={login}
        className="btn-mint rounded-md px-4 py-1.5 text-[10px] uppercase tracking-[0.15em]"
      >
        Login
      </button>
    );
  }
  const wAddr = user?.wallet?.address;
  const display =
    user?.email?.address ||
    user?.google?.email ||
    (wAddr ? `${wAddr.slice(0, 6)}…${wAddr.slice(-4)}` : "Account");
  return (
    <button
      onClick={async () => {
        clearAllAgents();
        await logout();
      }}
      className="rounded-md border border-[var(--mint)]/30 bg-[var(--mint)]/5 px-3 py-1.5 text-[10px] uppercase tracking-[0.15em] text-[var(--mint)] hover:bg-[var(--mint)]/10 transition font-mono"
    >
      {display}
    </button>
  );
}

function RainbowConnect() {
  return (
    <ConnectButton.Custom>
      {({
        account,
        chain,
        openAccountModal,
        openChainModal,
        openConnectModal,
        mounted,
      }) => {
        const ready = mounted;
        const connected = ready && account && chain;
        return (
          <div
            {...(!ready && {
              "aria-hidden": true,
              style: { opacity: 0, pointerEvents: "none", userSelect: "none" },
            })}
          >
            {(() => {
              if (!connected) {
                return (
                  <button
                    onClick={openConnectModal}
                    className="btn-mint rounded-md px-4 py-1.5 text-[10px] uppercase tracking-[0.15em]"
                  >
                    Connect
                  </button>
                );
              }
              if (chain.unsupported) {
                return (
                  <button
                    onClick={openChainModal}
                    className="btn-crimson rounded-md px-4 py-1.5 text-[10px] uppercase tracking-[0.15em]"
                  >
                    Wrong network
                  </button>
                );
              }
              return (
                <button
                  onClick={openAccountModal}
                  className="rounded-md border border-[var(--mint)]/30 bg-[var(--mint)]/5 px-3 py-1.5 text-[10px] uppercase tracking-[0.15em] text-[var(--mint)] hover:bg-[var(--mint)]/10 transition font-mono"
                >
                  {account.displayName}
                </button>
              );
            })()}
          </div>
        );
      }}
    </ConnectButton.Custom>
  );
}

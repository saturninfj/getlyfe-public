"use client";

import "@rainbow-me/rainbowkit/styles.css";
import { RainbowKitProvider, darkTheme } from "@rainbow-me/rainbowkit";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { wagmiConfig, privyWagmiConfig } from "@/lib/wagmi-config";
import { PRIVY_APP_ID } from "@/lib/auth-mode";
import { PrivyProvider } from "@privy-io/react-auth";
import { SmartWalletsProvider } from "@privy-io/react-auth/smart-wallets";
import { WagmiProvider as PrivyWagmiProvider } from "@privy-io/wagmi";
import { arbitrum } from "viem/chains";

export function Web3Provider({ children }: { children: React.ReactNode }) {
  const [qc] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000 } },
      })
  );

  // Privy mode: when NEXT_PUBLIC_PRIVY_APP_ID is set, use Privy stack
  // (Google/email login + embedded wallet). Falls back to RainbowKit otherwise.
  if (PRIVY_APP_ID) {
    return (
      <PrivyProvider
        appId={PRIVY_APP_ID}
        config={{
          appearance: {
            theme: "dark",
            accentColor: "#00ffa3",
            logo: "/icons/icon.svg",
            showWalletLoginFirst: false,
          },
          loginMethods: ["google", "email", "wallet"],
          embeddedWallets: {
            ethereum: {
              createOnLogin: "users-without-wallets",
            },
          },
          defaultChain: arbitrum,
          supportedChains: [arbitrum],
        }}
      >
        <SmartWalletsProvider>
          <QueryClientProvider client={qc}>
            <PrivyWagmiProvider config={privyWagmiConfig}>
              {children}
            </PrivyWagmiProvider>
          </QueryClientProvider>
        </SmartWalletsProvider>
      </PrivyProvider>
    );
  }

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={qc}>
        <RainbowKitProvider
          theme={darkTheme({
            accentColor: "#00ffa3",
            accentColorForeground: "#050505",
            borderRadius: "small",
            fontStack: "system",
            overlayBlur: "small",
          })}
          modalSize="compact"
        >
          {children}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

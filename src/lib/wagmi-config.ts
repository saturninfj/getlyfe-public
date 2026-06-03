import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { createConfig } from "@privy-io/wagmi";
import { http } from "wagmi";
import { arbitrum, mainnet } from "wagmi/chains";

// Hyperliquid runs on its own L1, but the EVM signing for approveAgent uses
// Arbitrum chain id (0xa4b1) per HL spec.

export const wagmiConfig = getDefaultConfig({
  appName: "get lyfe",
  projectId:
    process.env.NEXT_PUBLIC_WC_PROJECT_ID || "00000000000000000000000000000000",
  chains: [arbitrum, mainnet],
  ssr: true,
});

// Separate config for Privy stack (it needs its own provider hook).
export const privyWagmiConfig = createConfig({
  chains: [arbitrum, mainnet],
  transports: {
    [arbitrum.id]: http(),
    [mainnet.id]: http(),
  },
});

// Hyperliquid bridge integration on Arbitrum One.
//
// To deposit: ERC20 transfer USDC to the bridge contract address.
// HL listener credits the sender's HL clearinghouse balance after ~5s.
// Min deposit: $5.

import { arbitrum } from "viem/chains";

export const ARBITRUM_CHAIN_ID = arbitrum.id; // 42161

// Native USDC (Circle) on Arbitrum One — what HL accepts.
export const USDC_ARBITRUM = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831" as const;

// Hyperliquid L1 bridge on Arbitrum.
export const HL_BRIDGE = "0x2Df1c51E09aECF9cacB7bc98cB1742757f163dF7" as const;

export const USDC_DECIMALS = 6;

// Standard ERC20 ABI subset (transfer + balanceOf) + EIP-3009 transferWithAuthorization.
// EIP-3009 lets EOA sign off-chain to authorize a transfer; any relayer
// (incl. our Pimlico-sponsored smart wallet) can submit on-chain. USDC native
// on Arbitrum supports it. This is how we get gasless deposit while keeping
// HL identity = EOA (USDC moves FROM EOA → bridge → HL credits EOA).
export const USDC_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "transferWithAuthorization",
    stateMutability: "nonpayable",
    inputs: [
      { name: "from", type: "address" },
      { name: "to", type: "address" },
      { name: "value", type: "uint256" },
      { name: "validAfter", type: "uint256" },
      { name: "validBefore", type: "uint256" },
      { name: "nonce", type: "bytes32" },
      { name: "v", type: "uint8" },
      { name: "r", type: "bytes32" },
      { name: "s", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "authorizationState",
    stateMutability: "view",
    inputs: [
      { name: "authorizer", type: "address" },
      { name: "nonce", type: "bytes32" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

// EIP-3009 EIP-712 domain & types for USDC on Arbitrum.
// USDC contract uses name "USD Coin" and version "2".
export const USDC_EIP712_DOMAIN = {
  name: "USD Coin",
  version: "2",
  chainId: ARBITRUM_CHAIN_ID,
  verifyingContract: USDC_ARBITRUM,
} as const;

export const TRANSFER_WITH_AUTH_TYPES = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;

// Convert UI float USDC → bigint base units (6 decimals)
export function toUsdcUnits(amount: number): bigint {
  return BigInt(Math.round(amount * 10 ** USDC_DECIMALS));
}

// Convert bigint base units → UI float USDC
export function fromUsdcUnits(amount: bigint): number {
  return Number(amount) / 10 ** USDC_DECIMALS;
}

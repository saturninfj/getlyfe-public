/**
 * Server-side agent-ownership check.
 *
 * Our order/cancel routes receive { privateKey, accountAddress } from the
 * client. The agent's private key alone proves which agent is signing — but
 * NOT which main account the agent belongs to. Without verification, anyone
 * could submit a request claiming a different accountAddress, getting the
 * trade attributed to a victim in our KV logs even though HL routes it
 * correctly to the agent's real owner.
 *
 * This helper queries HL for the claimed main account's authorized agents
 * and asserts the derived agent address is in that list. Returns null on
 * success, or an HTTP-style { status, error } object on failure.
 */
export type AgentVerifyResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

type ExtraAgent = { name: string; address: string; validUntil: number };

export async function verifyAgentOwnership(
  agentAddress: string,
  accountAddress: string
): Promise<AgentVerifyResult> {
  const agent = agentAddress.toLowerCase();
  const account = accountAddress.toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(agent) || !/^0x[a-f0-9]{40}$/.test(account)) {
    return { ok: false, status: 400, error: "invalid address format" };
  }
  try {
    const r = await fetch("https://api.hyperliquid.xyz/info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "extraAgents", user: account }),
    });
    if (!r.ok) {
      return { ok: false, status: 503, error: "agent verification unavailable" };
    }
    const agents = (await r.json()) as ExtraAgent[];
    if (!Array.isArray(agents)) {
      return { ok: false, status: 503, error: "agent verification unavailable" };
    }
    const now = Date.now();
    const matched = agents.some(
      (a) =>
        a.address?.toLowerCase() === agent &&
        (a.validUntil ?? 0) > now
    );
    if (!matched) {
      return {
        ok: false,
        status: 403,
        error: "agent not authorized for accountAddress",
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 503, error: "agent verification unavailable" };
  }
}

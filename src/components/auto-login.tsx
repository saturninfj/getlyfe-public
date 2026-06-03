"use client";

import { useEffect, useRef } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { USING_PRIVY } from "@/lib/auth-mode";

/**
 * Auto-trigger Privy login modal when the URL carries `?login=1`.
 *
 * Tweet drafts from the Getlyfe-X agent append `&login=1` to every
 * perp/outcome URL so first-time clickers from social see the
 * sign-up prompt immediately instead of staring at a price chart
 * wondering how to trade.
 *
 * Behavior:
 *  - Auth disabled (no Privy in this env): no-op.
 *  - Already authenticated: no-op (clean the param so refreshes don't loop).
 *  - Privy ready + not authenticated: call login() once, then strip the
 *    param via replaceState so the modal doesn't re-pop on refresh.
 */
export function AutoLogin() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const triggered = useRef(false);
  const wantsLogin = sp?.get("login") === "1";

  // Privy hooks only work when the provider is mounted (USING_PRIVY).
  // Guard with a conditional render at the call site OR a try/catch
  // here. Using two components keeps the hook order stable.
  return wantsLogin && USING_PRIVY ? (
    <PrivyAutoLogin
      pathname={pathname}
      sp={sp}
      router={router}
      triggered={triggered}
    />
  ) : null;
}

function PrivyAutoLogin({
  pathname,
  sp,
  router,
  triggered,
}: {
  pathname: string;
  sp: URLSearchParams | null;
  router: ReturnType<typeof useRouter>;
  triggered: React.MutableRefObject<boolean>;
}) {
  const { ready, authenticated, login } = usePrivy();

  useEffect(() => {
    if (!ready) return;
    if (triggered.current) return;
    triggered.current = true;

    // Strip the param so refresh/back doesn't re-open the modal.
    const params = new URLSearchParams(sp?.toString() ?? "");
    params.delete("login");
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });

    if (!authenticated) {
      login();
    }
  }, [ready, authenticated, login, pathname, sp, router, triggered]);

  return null;
}

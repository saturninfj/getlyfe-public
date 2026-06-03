"use client";

import { usePathname } from "next/navigation";
import { useTheme } from "@/components/theme-provider";
import { BottomTabBar } from "@/components/bottom-tab-bar";

/** Routes where the bottom tab bar should hide — focused task screens
 *  (entry/order pages) match phantom's behavior of dedicating the full
 *  viewport to the action. */
function shouldHideTabBar(pathname: string): boolean {
  // /perps/<symbol>/<side> — long/short amount entry screen
  if (/^\/perps\/[^/]+\/(long|short)\/?$/.test(pathname)) return true;
  return false;
}

/** Bottom tab bar visibility:
 *  - Lite: shown on every breakpoint (mobile shell is the whole experience).
 *  - Pro:  shown only on narrow viewports (mobile Pro otherwise has no nav).
 *  - Focused task routes hide the bar entirely. */
export function LiteBottomNav() {
  const { mode } = useTheme();
  const pathname = usePathname() || "/";
  if (shouldHideTabBar(pathname)) return null;
  if (mode === "lite") return <BottomTabBar />;
  // Pro mode — wrap so it disappears at md+ (desktop has full top nav).
  return (
    <div className="md:hidden">
      <BottomTabBar />
    </div>
  );
}

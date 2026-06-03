"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

/**
 * Browser-back button for perp pages.
 *
 * Wilsen 2026-05-26: "pro mode abis milih 1 perp gak bisa back".
 * PerpHeader had zero navigation, this fills the gap.
 *
 * Uses `router.back()` when there's history (e.g., user came from
 * portfolio or screener), falls back to `/perps` for direct landings
 * (tweet link → perp page → press back = sensible default destination,
 * not a dead browser-back into nothing).
 */
export function PerpBackButton({
  className = "",
  fallback = "/perps",
}: {
  className?: string;
  fallback?: string;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        if (typeof window !== "undefined" && window.history.length > 1) {
          router.back();
        } else {
          router.push(fallback);
        }
      }}
      aria-label="Back"
      className={
        className ||
        "inline-flex items-center gap-1.5 -ml-2 px-2 py-1 rounded-md text-foreground/80 hover:text-foreground hover:bg-secondary transition"
      }
    >
      <ChevronLeft className="size-5" />
    </button>
  );
}

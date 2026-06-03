import Link from "next/link";

/**
 * Trade-screen error block. When the API surfaces `needsDexAbstraction`
 * (HIP-3 trade rejected because the user's xyz subaccount can't cover
 * margin and DEX abstraction is off), render a deep-link to the
 * Settings card so the user can fix it in one tap instead of hunting
 * through menus.
 *
 * `/settings#hip-3` scrolls straight to the DexAbstractionSettings
 * card (id="hip-3", scroll-mt-24 to clear the sticky header).
 */
export function OrderError({
  msg,
  needsDexAbstraction,
}: {
  msg: string;
  needsDexAbstraction?: boolean;
}) {
  if (!msg) return null;
  return (
    <div className="rounded-md border border-[var(--crimson)]/30 bg-[var(--crimson)]/5 p-3 text-xs text-[var(--crimson)] space-y-2">
      <p className="leading-relaxed">{msg}</p>
      {needsDexAbstraction && (
        <Link
          href="/settings#hip-3"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--mint)] text-[var(--primary-foreground)] text-[11px] uppercase tracking-[0.15em] font-semibold no-underline hover:opacity-90"
        >
          Enable HIP-3 trading →
        </Link>
      )}
    </div>
  );
}

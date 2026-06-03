"use client";

import { useTheme } from "@/components/theme-provider";
import { PerpsTable } from "@/components/perps-table";
import { PerpsLite } from "@/components/perps/perps-lite";
import type { PerpRow } from "@/app/perps/page";

/** Mode-aware switch — Pro shows the dense PerpsTable, Lite shows the
 *  phantom-style mobile card list. */
export function PerpsListSwitch({ rows }: { rows: PerpRow[] }) {
  const { mode } = useTheme();
  if (mode === "lite") return <PerpsLite rows={rows} />;
  return <PerpsTable rows={rows} />;
}

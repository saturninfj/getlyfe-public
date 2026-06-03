import { test, expect } from "@playwright/test";

// Lite-mode perp order-sizing entry. Regression guard for the Indonesian
// "20.000" under-size bug (2026-05-29): users write thousands as "20.000",
// the numpad's "." (capped at 2 decimals) silently dropped the 5th digit →
// "20.00" = $20 instead of $20,000. Fix: Lite amount is integer-only (no "."
// key) + thousands-grouped display. No wallet needed — pure input UI.
test.describe("Perp Lite entry — amount sizing", () => {
  test("numpad is integer-only and types a whole-dollar grouped amount", async ({
    page,
  }) => {
    await page.goto("/perps/HYPE/long");
    await page.waitForSelector('button[aria-label="0"]', { timeout: 20_000 });

    // The "." key must be gone — pressing it (Indo thousands habit) is exactly
    // what dropped digits before.
    await expect(page.locator('button[aria-label="."]').first()).toBeDisabled();

    // Type 2,0,0,0,0 → must render "$20,000", never "$20" / "$20.00".
    for (const d of ["2", "0", "0", "0", "0"]) {
      await page.locator(`button[aria-label="${d}"]`).first().click();
    }
    await expect(page.locator("div.text-5xl").first()).toContainText("$20,000");
  });
});

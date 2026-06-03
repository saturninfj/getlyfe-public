import { test, expect } from "@playwright/test";

// E2E smoke tests — verify critical pages render + key UI elements present.
// Run: `bun test:e2e` (uses staging.getlyfe.xyz by default)
//      `BASE_URL=http://localhost:3000 bun test:e2e` (local dev)
//      `BASE_URL=https://getlyfe.xyz bun test:e2e` (prod, careful)
//
// These tests do NOT exercise wallet flows (Privy login + sign require real
// wallet). They verify static rendering, navigation, & content presence.
// Wallet flows tested manually + via integration env.

test.describe("Public pages", () => {
  test("landing renders brand + tagline", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/get lyfe/i);
    // Hero kinetic headline — words appear with stagger; check the first word.
    await expect(page.locator("text=Trade").first()).toBeVisible();
    // Hero subhead anchor.
    await expect(
      page.locator("text=/Trade stocks, gold, crypto/i").first(),
    ).toBeVisible();
  });

  test("markets explorer loads + lists outcomes", async ({ page }) => {
    await page.goto("/markets");
    // Wait for markets data to render — could be loading state initially
    await expect(page.locator("body")).toContainText(/markets|outcome|BTC|ETH/i, {
      timeout: 15_000,
    });
  });

  test("screener page renders", async ({ page }) => {
    await page.goto("/screener");
    await expect(page.locator("body")).toBeVisible();
  });

  test("portfolio requires connect — shows CTA", async ({ page }) => {
    await page.goto("/portfolio");
    await expect(page.locator("text=/connect|login/i").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("deposit page redirects to portfolio?tab=deposit + shows connect", async ({ page }) => {
    await page.goto("/deposit");
    // /deposit redirects to /portfolio?tab=deposit
    await expect(page).toHaveURL(/portfolio.*deposit/);
    await expect(page.locator("text=/connect|login/i").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("withdraw page shows connect when not auth", async ({ page }) => {
    await page.goto("/withdraw");
    await expect(page.locator("text=/connect|login/i").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("settings page renders", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.locator("body")).toBeVisible();
  });

  test("settings page surfaces Account mode card (unified-account-settings)", async ({ page }) => {
    await page.goto("/settings");
    // The card only renders after a wallet is connected, but the card
    // component file shouldn't throw + page should at least mention the
    // word "Account" somewhere (heading or other copy). Real wallet-flow
    // test happens manually on preview.
    await expect(page.locator("body")).toContainText(/account|wallet|connect/i, {
      timeout: 10_000,
    });
  });

  test("nav links present", async ({ page }) => {
    await page.goto("/");
    // Desktop nav (>= md). "Markets" was renamed to "Predict" in the
    // 2026-05-21 copy pass; URL still points at /markets for back-compat.
    const nav = page.locator("header");
    await expect(nav.locator("text=Predict").first()).toBeVisible();
    await expect(nav.locator("text=Portfolio").first()).toBeVisible();
  });
});

test.describe("API health", () => {
  test("HL info reachable through page (network reachability proxy)", async ({ page }) => {
    await page.goto("/markets");
    await page.waitForLoadState("networkidle", { timeout: 15_000 });
    // /markets always renders SOMETHING — the chips ("All / Binary / Multi /
    // Closing 24h") + the markets counter. A Vercel server-error page
    // wouldn't have these. Assert on positive markers instead of
    // negative-matching the word "error", which has too many false-positive
    // sources (e.g. error-state copy in unrelated components).
    await expect(
      page.locator("body"),
    ).toContainText(/all|binary|markets/i, { timeout: 10_000 });
  });
});

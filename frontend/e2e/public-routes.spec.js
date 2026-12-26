import { expect, test } from "@playwright/test";

test.describe("public routes (e2e)", () => {
  test("collectibles page shows catalog heading", async ({ page }) => {
    await page.goto("/collectibles");
    await expect(page.getByRole("heading", { name: "Collectibles" })).toBeVisible();
  });

  test("collectible detail page sets distinct title and canonical", async ({ page }) => {
    await page.goto("/collectibles/LT24-ELS-01/LT24-ELS-01-DUN");
    await expect(page.getByRole("heading", { name: "Elsecaller #01" })).toBeVisible();
    await expect(page).toHaveTitle(
      "Elsecaller #01 · Dun · Stormlight Lost Tales — Story Deck · ShardStash",
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /Elsecaller #01/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://shardstash.web.app/collectibles/LT24-ELS-01/LT24-ELS-01-DUN",
    );
  });

  test("login page renders sign-in heading", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page.getByRole("heading", { name: /Sign in to ShardStash/i })).toBeVisible();
  });

  test("guest preview opens collection, matches, and account without signing in", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Quick sign in" })).toHaveCount(0);
    await page.getByRole("button", { name: "Preview as guest" }).click();
    await expect(page.getByText("Hi, Guest")).toBeVisible();
    await page.getByRole("navigation").getByRole("link", { name: "Collection" }).click();
    await expect(page.getByRole("heading", { name: "Your Collection" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Nothing is saved");
    await page.getByRole("navigation").getByRole("link", { name: "Matches" }).click();
    await expect(page.getByRole("heading", { name: "Matches", exact: true })).toBeVisible();
    await page.getByRole("navigation").getByRole("link", { name: "Account" }).click();
    await expect(page.getByRole("heading", { name: "Account Settings" })).toBeVisible();
    await page.getByRole("button", { name: "End preview" }).click();
    await expect(page.getByRole("button", { name: "Preview as guest" })).toBeVisible();
  });

  test("about page is public and shows feedback contacts", async ({ page }) => {
    await page.goto("/about");
    await expect(page.getByRole("heading", { name: "About" })).toBeVisible();
    await expect(page.getByText(/ShardStash has two jobs/)).toBeVisible();
    await expect(page.getByRole("link", { name: "shardstashinfo@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:shardstashinfo@gmail.com?subject=ShardStash%20feedback",
    );
    await expect(page.getByRole("main")).toContainText("gimpy_12");
    await expect(page.getByRole("main")).toContainText("1bjax");
    await expect(page.getByRole("main")).toContainText("Sanderson Collectors Guild");
    await expect(page.getByRole("main")).toContainText("Story Deck Bazaar");
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "About" })).toBeVisible();
  });

  test("footer feedback modal shows shared email and Discord contacts", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("button", { name: "Feedback" }).click();

    const dialog = page.getByRole("dialog", { name: "Send site feedback" });
    await expect(dialog).toContainText("not trade match contact");
    await expect(dialog.getByRole("link", { name: "shardstashinfo@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:shardstashinfo@gmail.com?subject=ShardStash%20feedback",
    );
    await expect(dialog).toContainText("gimpy_12");
    await expect(dialog).toContainText("1bjax");
  });

  test("privacy and terms pages are public with footer links", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();
    await expect(
      page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }),
    ).toBeVisible();
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "Terms" })).toBeVisible();

    await page.goto("/terms");
    await expect(page.getByRole("heading", { name: "Terms of Use" })).toBeVisible();
  });

  test("/t/:shareId shows unavailable state when not shared", async ({ page }) => {
    await page.goto("/t/does-not-exist");
    await expect(page.getByRole("heading", { name: /isn't shared anymore/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Start your own collection/i })).toBeVisible();
  });

  test("robots.txt and favicon.svg are real static files", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBeTruthy();
    const robotsBody = await robots.text();
    expect(robotsBody).toContain("User-agent");
    expect(robotsBody).toContain("Disallow: /account");
    expect(robotsBody).toContain("Sitemap: https://shardstash.web.app/sitemap.xml");

    const favicon = await request.get("/favicon.svg");
    expect(favicon.ok()).toBeTruthy();
    expect(favicon.headers()["content-type"]).toMatch(/image\/svg\+xml/);
  });
});

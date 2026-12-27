import { expect, test } from "@playwright/test";

test.describe("smoke (e2e)", () => {
  test("sitemap.xml is a real XML file with catalog URLs", async ({ request }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.ok()).toBeTruthy();
    const body = await response.text();
    expect(body).toMatch(/^<\?xml/);
    expect(body).toContain("https://shardstash.web.app/collectibles/LT24-ELS-01");
    expect(body).not.toContain("/account");
    expect(body).not.toContain("/t/");
  });

  test("home loads with main navigation links", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation")).toBeVisible();
    await expect(page).toHaveTitle("ShardStash");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://shardstash.web.app/",
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /Track your Lost Tales Story Deck cards/,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://shardstash.web.app/og-image.png",
    );
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute(
      "content",
      "1200",
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );
    await expect(page.getByRole("link", { name: "ShardStash" })).toBeVisible();
    await expect(
      page.getByRole("navigation").getByRole("link", { name: "Collectibles" }),
    ).toBeVisible();
    await expect(page.getByRole("navigation").getByRole("link", { name: "Home" })).toBeVisible();
  });

  test("home hero shows growth copy and primary CTA", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Find trades for your Brandon Sanderson cards and pins.",
      }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Track your Cosmere collection in minutes, flag your extras and wants, and get matched with collectors ready to swap.",
      ),
    ).toBeVisible();
    const hero = page.locator("section.home-hero");
    await expect(hero.getByRole("link", { name: "Find my trades" })).toHaveAttribute(
      "href",
      "/getting-started",
    );
    await expect(hero.getByRole("link", { name: "Already have a list? Sign in" })).toHaveAttribute(
      "href",
      "/auth/login",
    );
    await expect(hero.getByRole("link", { name: "log my chasm friend pins" })).toHaveCount(0);
    await expect(hero.getByRole("button", { name: "Sign In" })).toHaveCount(0);
    await expect(hero.getByRole("link", { name: "View Collectibles" })).toHaveCount(0);
  });
});

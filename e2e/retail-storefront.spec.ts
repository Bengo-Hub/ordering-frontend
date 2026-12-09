import { expect, test, type Page } from "@playwright/test";

/**
 * Retail storefront upgrade: hero slides, product card rail (quick view, compare), deal badge
 * maths, Buy via WhatsApp and the SEO routes. Runs against a retail tenant with a support phone
 * (Alpha China Market by default). Read only: nothing is ordered or saved server side; the deal
 * is a mocked promotions response, so no real promotion is created.
 */

const SLUG = process.env.E2E_RETAIL_SLUG || "alpha-china-market";

function origin(baseURL: string | undefined): string {
  return new URL(baseURL ?? "https://ordering.codevertexafrica.com").origin;
}

async function openHome(page: Page, baseURL: string | undefined) {
  await page.goto(`${origin(baseURL)}/${SLUG}`);
  await expect(page.getByTestId("hero-carousel")).toBeVisible({ timeout: 30_000 });
  // The cookie notice sits over the bottom of the page (and the compare tray); answer it.
  const reject = page.getByRole("button", { name: "Reject optional" });
  if (await reject.isVisible().catch(() => false)) await reject.click();
}

async function firstCard(page: Page) {
  const card = page.locator("[data-product-card]").first();
  await card.scrollIntoViewIfNeeded();
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.hover();
  return card;
}

test.describe("retail storefront", () => {
  test("hero shows labelled slides with dots, arrows and pause", async ({ page, baseURL }) => {
    await openHome(page, baseURL);
    const hero = page.getByTestId("hero-carousel");
    await expect(hero).toHaveAttribute("aria-roledescription", "carousel");
    const slides = hero.locator('[aria-roledescription="slide"]');
    expect(await slides.count()).toBeGreaterThanOrEqual(3);
    await expect(slides.first()).toHaveAttribute("aria-label", /^1 of \d+: /);

    // Stop autoplay first so the slide in view does not move during the checks.
    await hero.getByRole("button", { name: "Pause slides" }).click();
    await expect(hero.getByRole("button", { name: "Play slides" })).toBeVisible();
    const dots = hero.getByRole("button", { name: /Go to slide/ });
    await dots.first().click();
    await expect(dots.first()).toHaveAttribute("aria-current", "true");
    await dots.nth(1).click();
    await expect(dots.nth(1)).toHaveAttribute("aria-current", "true");
    await expect(slides.nth(1)).not.toHaveAttribute("aria-hidden", "true");
  });

  test("deal badge and was/now prices agree", async ({ page, baseURL, request }) => {
    const api = "https://orderingapi.codevertexafrica.com/api/v1";
    // The same first page the home page loads; retried a few times (the API rate-limits bursts).
    let rows: { sku: string }[] = [];
    for (let attempt = 0; attempt < 4 && rows.length === 0; attempt++) {
      if (attempt > 0) await new Promise((r) => setTimeout(r, 2000 * attempt));
      const list = await request.get(`${api}/${SLUG}/catalog/items?page=1&limit=60`);
      if (list.ok()) rows = ((await list.json()).data ?? []) as { sku: string }[];
    }
    expect(rows.length).toBeGreaterThan(0);
    const skus = rows.map((i) => i.sku);
    await page.route("**/promotions/deals", (route) =>
      route.fulfill({
        json: [
          {
            id: "e2e-deal",
            name: "E2E 20% off",
            start_at: "2026-01-01T00:00:00Z",
            end_at: null,
            is_flash_sale: false,
            rule: {
              scope_type: "item",
              scope_ids: skus,
              discount_type: "percentage",
              discount_value: 20,
              max_discount: 0,
            },
          },
        ],
      }),
    );
    await openHome(page, baseURL);
    const badge = page.getByTestId("discount-badge").first();
    await badge.scrollIntoViewIfNeeded();
    await expect(badge).toHaveText("-20%");
    const card = page.locator("[data-product-card]", { has: badge }).first();
    const prices = (await card.getByTestId("card-price").innerText())
      .match(/[\d,]+(\.\d+)?/g)!
      .map((n) => Number(n.replace(/,/g, "")));
    const [now, was] = prices;
    expect(was).toBeGreaterThan(now!);
    expect(Math.abs(now! - was! * 0.8)).toBeLessThanOrEqual(1);
  });

  test("quick view opens with price, add to cart and details link", async ({ page, baseURL }) => {
    await openHome(page, baseURL);
    const card = await firstCard(page);
    await card.getByRole("button", { name: /^Quick view/ }).click();
    const dialog = page.getByTestId("quick-view");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId("quick-view-price")).toContainText("KES");
    await expect(dialog.getByRole("link", { name: "View full details" })).toBeVisible();
    await expect(
      dialog
        .getByRole("button", { name: /Add to cart/ })
        .or(dialog.getByRole("link", { name: /option/i })),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("compare tray collects products and the compare page lists them", async ({
    page,
    baseURL,
  }) => {
    await openHome(page, baseURL);
    const cards = page.locator("[data-product-card]");
    for (const i of [0, 1]) {
      const card = cards.nth(i);
      await card.scrollIntoViewIfNeeded();
      await card.hover();
      await card.getByRole("button", { name: /^Compare/ }).click();
    }
    const tray = page.getByTestId("compare-tray");
    await expect(tray).toContainText("Compare (2)");
    await tray.getByRole("link", { name: /Compare \(2\)/ }).click();
    await expect(page).toHaveURL(new RegExp(`/${SLUG}/compare$`));
    const table = page.getByTestId("compare-table");
    await expect(table).toBeVisible();
    await expect(table.locator("thead th")).toHaveCount(2);
    await expect(table.getByRole("rowheader", { name: "Price" })).toBeVisible();
  });

  test("Buy via WhatsApp opens a prefilled chat with the store", async ({ page, baseURL }) => {
    await openHome(page, baseURL);
    const card = await firstCard(page);
    const name = (await card.locator("h3").first().innerText()).trim();
    const link = card.getByTestId("buy-via-whatsapp");
    const href = (await link.getAttribute("href"))!;
    expect(href).toMatch(/^https:\/\/wa\.me\/254\d{9}\?text=/);
    const text = decodeURIComponent(href.split("?text=")[1]!);
    expect(text).toContain(name);
    expect(text).toMatch(/KES [\d,]+/);
    expect(text).toContain(`/${SLUG}/catalog/`);
    await expect(link).toHaveAttribute("target", "_blank");
  });

  test("robots, sitemap and product JSON-LD", async ({ page, baseURL, request }) => {
    const o = origin(baseURL);
    const robots = await (await request.get(`${o}/robots.txt`)).text();
    expect(robots).toContain("Sitemap:");
    expect(robots).toContain("Disallow: /*/checkout");

    const sitemap = await request.get(`${o}/${SLUG}/sitemap.xml`);
    expect(sitemap.headers()["content-type"]).toContain("xml");
    const xml = await sitemap.text();
    expect(xml).toContain("<urlset");
    const productUrl = xml.match(/<loc>([^<]*\/catalog\/[^<?]+)<\/loc>/)?.[1];
    expect(productUrl).toBeTruthy();

    const id = productUrl!.split("/catalog/")[1]!;
    await page.goto(`${o}/${SLUG}/catalog/${id}`);
    const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
    const data = JSON.parse(ld!);
    expect(data["@type"]).toBe("Product");
    expect(data.offers.priceCurrency).toBe("KES");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/catalog\//);
  });
});

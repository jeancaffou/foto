const { test, expect } = require("@playwright/test");

async function expectVisibleTextFloor(page, minimumPixels = 14.07) {
  const undersized = await page.evaluate((minimum) => Array.from(document.body.querySelectorAll("*"))
    .filter((element) => Array.from(element.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim()))
    .filter((element) => {
      const style = getComputedStyle(element);
      const bounds = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && bounds.width > 0 && bounds.height > 0;
    })
    .map((element) => ({
      element: `${element.tagName.toLowerCase()}${element.className ? `.${String(element.className).trim().replace(/\s+/g, ".")}` : ""}`,
      fontSize: parseFloat(getComputedStyle(element).fontSize),
      text: element.textContent.trim().replace(/\s+/g, " ").slice(0, 80)
    }))
    .filter((item) => item.fontSize < minimum), minimumPixels);

  expect(undersized).toEqual([]);
}

test("renders the complete portfolio structure without horizontal overflow", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Aerial & cave");
  await expect(page.locator(".work-card")).toHaveCount(8);
  await expect(page.locator("#about")).toBeVisible();
  await expect(page.locator(".about__fact-icon")).toHaveCount(3);
  await expect(page.locator("#press")).toBeVisible();
  await expect(page.locator("#press-title a")).toHaveAttribute("href", "/press/");
  await expect(page.locator(".press-card")).toHaveCount(14);
  await expect(page.locator('.press-card[href="/press/ce-si-amater-se-ne-pomeni-da-si-slab/"]')).toHaveCount(1);
  await expect(page.locator('.press-card[href="/press/da-si-lahko-zares-ustvarjalen/"]')).toHaveCount(1);
  await expect(page.locator('.press-card[href="/press/ce-se-hoces-umakniti-gres-gor-ali-pa-dol/"]')).toHaveCount(1);
  await expect(page.locator('.press-card[href^="/"]')).toHaveCount(14);
  await expect(page.locator('.press-card[href^="http"]')).toHaveCount(0);
  await expect(page.locator('.press-card[href="/featured/mayors-award-postojna-2024/"]')).toHaveCount(1);
  await expect(page.locator('.press-card[href="/press/prepih-na-obisku-zan-kafol/"]')).toHaveCount(1);
  await expect(page.locator('.press-card[href="/press/zan-kafol-od-zgoraj-od-blizu/"]')).toHaveCount(1);
  await expect(page.locator('.feature-card[href^="/"]')).toHaveCount(3);
  await expect(page.locator(".feature-card")).toHaveCount(3);
  await expect(page.locator(".feature-card--natgeo")).toHaveAttribute("href", "/work/award-winning/");
  await expect(page.locator(".publication-mark img")).toHaveCount(10);
  await expect(page.locator(".publication-list a")).toHaveCount(0);
  await expect(page.locator('.publication-mark img[alt="24ur"]')).toHaveAttribute("src", "/assets/images/publication-24ur.svg");
  await expect(page.locator('.publication-mark img[alt="National Geographic"]')).toHaveAttribute("src", "/assets/images/logo-national-geographic.svg");
  await expect(page.locator(".ambassador-mark img")).toHaveAttribute("alt", "Visit Postojnsko");
  await expect(page.locator(".about__copy")).not.toContainText("Tourist ambassador");
  await expect(page.locator(".ambassador-mark")).toContainText("Tourist ambassador for Visit Postojnsko (Tourism Postojna)");
  await expect(page.locator('.work-card[href="/work/water-and-ice/"] img')).toHaveAttribute("src", /20231105-DJI_0307-Pano/);
  await expect(page.locator(".work-card__type").filter({ hasText: /^\d+ photographs$/ })).toHaveCount(0);
  await expect(page.locator(".feature-card--postojna")).toContainText("Mayor's Award, Postojna, 2024");
  await expect(page.locator(".feature-card--postojna")).toContainText("Special achievements in photography and promotion of the Municipality of Postojna, Slovenia");
  await expect(page.locator(".feature-card").nth(1)).toHaveClass(/feature-card--postojna/);
  await expect(page.locator(".feature-card").nth(2)).toHaveClass(/feature-card--nikon/);
  await expect(page.locator(".feature-card--nikon")).toContainText("I Am Nikon photo contest, second place, 2010");
  await expect(page.locator(".feature-card--nikon")).toContainText("Photo titled Jaz sem Raketa (I Am a Rocket) won second place on I Am Nikon photo contest");
  await expect(page.locator('.press-card[href="/featured/mayors-award-postojna-2024/"]')).toContainText("Mayor's Award for Photography, 2024");
  await expect(page.locator(".about__facts")).toContainText("Karst Research Institute");
  await expect(page.locator(".hero__intro")).toContainText("Photo stories shaped by flight");
  await expect(page.locator(".post-card")).toHaveCount(3);
  await expect(page.locator("#journal-title a")).toHaveAttribute("href", "/en/blog/");
  await expect(page.locator('a[href*="blog.kafol.net"]')).toHaveCount(0);
  await expect(page.locator('.work-card[href^="/work/"]')).toHaveCount(8);
  await expect(page.locator('.work-card[href*="#"]')).toHaveCount(0);
  await expect(page.locator('.work-card[href^="/work/land-and-life/"]')).toHaveCount(1);
  await expect(page.locator('.work-card[href*="wild-places"]')).toHaveCount(0);
  await expect(page.locator('.work-card[href^="/work/award-winning/"]').nth(1)).toContainText("Enlightened (All Milky Ways Lead to Rakov Škocjan)");
  await expect(page.locator(".feature-card--natgeo")).toContainText("Enlightened (All Milky Ways Lead to Rakov Škocjan)");
  await expect(page.getByText("Illumination", { exact: true })).toHaveCount(0);
  await expectVisibleTextFloor(page);

  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(horizontalOverflow).toBe(false);

  const heroPanels = await page.locator(".hero__image").evaluateAll((panels) => panels.map((panel) => {
    const bounds = panel.getBoundingClientRect();
    return { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom, width: bounds.width };
  }));
  expect(heroPanels[0].width).not.toBe(heroPanels[1].width);
  expect(heroPanels[0].right - heroPanels[1].left).toBeGreaterThan(30);
  expect(Math.abs(heroPanels[0].top - heroPanels[1].top)).toBeLessThan(1);
  expect(Math.abs(heroPanels[0].bottom - heroPanels[1].bottom)).toBeLessThan(1);

  const alignedLeftEdges = await page.locator(".works, .about__inner, .featured").evaluateAll((items) => items.map((item) => item.getBoundingClientRect().left));
  expect(Math.max(...alignedLeftEdges) - Math.min(...alignedLeftEdges)).toBeLessThan(0.1);
  const alignedRightEdges = await page.locator(".works, .about__inner, .press").evaluateAll((items) => items.map((item) => item.getBoundingClientRect().right));
  expect(Math.max(...alignedRightEdges) - Math.min(...alignedRightEdges)).toBeLessThan(0.1);

  await page.evaluate(() => document.fonts.ready);
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((item) => item.classList.add("is-visible")));
  await page.locator("#top").scrollIntoViewIfNeeded();
  await page.waitForTimeout(750);

  await page.screenshot({ path: testInfo.outputPath("page.png"), fullPage: true });
});

test("aligns visible homepage bands to the max-width shell", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Max-width shell geometry only needs one desktop run");
  await page.setViewportSize({ width: 2100, height: 1000 });
  await page.goto("/");
  await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((item) => item.classList.add("is-visible")));

  const leftSelectors = [
    ".works > .section-label",
    ".work-grid",
    ".about__portrait",
    ".featured > .section-label",
    ".feature-grid",
    ".publication-list",
    ".ambassador-mark",
    ".journal__heading",
    ".site-footer__inner"
  ];
  const leftEdges = await Promise.all(leftSelectors.map((selector) => page.locator(selector).evaluate((item) => item.getBoundingClientRect().left)));
  expect(Math.max(...leftEdges) - Math.min(...leftEdges)).toBeLessThan(0.1);

  const shell = await page.locator(".works").evaluate((item) => {
    const bounds = item.getBoundingClientRect();
    return { left: bounds.left, right: bounds.right };
  });
  expect(shell.left).toBeCloseTo(280, 1);
  expect(shell.right).toBeCloseTo(1820, 1);
});

test("paginates the complete press archive without dropping entries", async ({ page }) => {
  await page.goto("/");
  await page.locator("#press").scrollIntoViewIfNeeded();

  await expect(page.locator("[data-press-pager]")).toBeVisible();
  await expect(page.locator("[data-press-total]")).toHaveText("03");
  await expect(page.locator(".press-card:visible")).toHaveCount(6);
  await expect(page.locator("[data-press-prev]")).toBeDisabled();
  await expect(page.locator('.press-card[href="/press/ce-se-hoces-umakniti-gres-gor-ali-pa-dol/"]')).toBeHidden();

  await page.locator("[data-press-next]").click();
  await expect(page.locator("[data-press-page]")).toHaveText("02");
  await expect(page.locator('.press-card[href="/press/ce-se-hoces-umakniti-gres-gor-ali-pa-dol/"]')).toBeVisible();
  await expect(page.locator('.press-card[href*="zanu-kafolu-se-je"]')).toBeVisible();
  await expect(page.locator(".press-card:visible")).toHaveCount(6);

  await page.locator("[data-press-next]").click();
  await expect(page.locator("[data-press-page]")).toHaveText("03");
  await expect(page.locator(".press-card:visible")).toHaveCount(2);
  await expect(page.locator("[data-press-next]")).toBeDisabled();
});

test("renders the complete editorial press archive with large local thumbnails", async ({ page }, testInfo) => {
  await page.goto("/press/");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("h1")).toContainText("Press &");
  await expect(page.locator(".press-archive-card")).toHaveCount(14);
  await expect(page.locator(".press-archive-card__description")).toHaveCount(14);
  await expect(page.locator('.press-archive-card a[href^="/"]')).toHaveCount(14);
  await expect(page.locator('.press-archive-card a[href^="http"]')).toHaveCount(0);
  await expectVisibleTextFloor(page);

  const paraglidingFeature = page.locator('.press-archive-card:has(a[href="/press/na-soncni-strani/"])');
  await expect(paraglidingFeature).toContainText("paragliding");
  await expect(paraglidingFeature.locator(".press-archive-card__description")).not.toContainText(/photography|karst/i);

  const firstImage = page.locator(".press-archive-card__image").first();
  const imageBounds = await firstImage.boundingBox();
  expect(imageBounds.width).toBeGreaterThan(testInfo.project.name === "mobile" ? 300 : 320);
  expect(imageBounds.height).toBeGreaterThan(testInfo.project.name === "mobile" ? 160 : 170);

  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(horizontalOverflow).toBe(false);
  await page.screenshot({ path: testInfo.outputPath("press-archive.png"), fullPage: true });
});

test("renders equivalent Slovenian portfolio, gallery, press, and feature pages", async ({ page }) => {
  await page.goto("/sl/");
  await expect(page.locator("html")).toHaveAttribute("lang", "sl");
  await expect(page.locator("h1")).toContainText("Zračna in jamska");
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/");
  await expect(page.locator('.work-card[href^="/sl/work/"]')).toHaveCount(8);
  await expect(page.locator('.press-card[href^="/sl/"]')).toHaveCount(14);
  await expect(page.locator('.post-card a[href^="/sl/"]')).toHaveCount(0);
  await expect(page.locator("#journal-title a")).toHaveAttribute("href", "/blog/");
  await expect(page.locator(".about__copy")).toContainText("Motivom sledim od širokih pogledov iz zraka");
  await expect(page.locator(".about__facts")).toContainText("Inštitut za raziskovanje krasa");
  await expectVisibleTextFloor(page);

  await page.goto("/sl/work/award-winning/");
  await expect(page.locator("h1")).toHaveText("Nagrajene fotografije");
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/work/award-winning/");
  await expect(page.locator(".award-entry").first()).toContainText("Razsvetljenje (Vse Mlečne ceste vodijo v Rakov Škocjan)");
  await expect(page.locator(".award-entry").first()).toContainText("Zmagovalka kategorije Pokrajina in skupna zmagovalka");
  await expect(page.locator(".award-entry").last()).toContainText("Zmagovalka kategorije Od zgoraj in skupna zmagovalka");
  await expect(page.locator(".award-entry").last()).toContainText("Presihajoče Cerkniško jezero je fenomen kraških pojavov");
  await expectVisibleTextFloor(page);

  await page.goto("/sl/press/");
  await expect(page.locator("h1")).toContainText("Mediji in");
  await expect(page.locator(".press-archive-card")).toHaveCount(14);
  await expect(page.locator('.press-archive-card a[href^="/sl/"]')).toHaveCount(14);
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/press/");

  await page.goto("/sl/press/ce-se-hoces-umakniti-gres-gor-ali-pa-dol/");
  await expect(page.locator(".press-detail__summary")).toContainText("letenje, raziskovanje jam in fotografijo");
  await expect(page.locator(".press-detail__meta")).toContainText("21. oktober 2023");
  await expect(page.locator(".press-detail__back")).toHaveAttribute("href", "/sl/press/");
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/press/ce-se-hoces-umakniti-gres-gor-ali-pa-dol/");

  await page.goto("/sl/featured/mayors-award-postojna-2024/");
  await expect(page.locator("h1")).toHaveText("Županovo priznanje, Postojna, 2024");
  await expect(page.locator(".press-detail__summary")).toContainText("posebne dosežke v fotografiji in promocijo Občine Postojna");
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/featured/mayors-award-postojna-2024/");

  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(horizontalOverflow).toBe(false);
});

test("renders category galleries and opens the local-image lightbox", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.locator(".work-card").first().click();
  await expect(page).toHaveURL(/\/work\/award-winning\/$/);
  await expect(page.locator(".gallery-tile")).toHaveCount(2);
  await expect(page.locator(".award-entry")).toHaveCount(2);
  await expect(page.locator(".award-entry__description")).toHaveCount(2);
  await expect(page.locator(".award-entry").first()).toContainText("Enlightened (All Milky Ways Lead to Rakov Škocjan)");
  await expect(page.locator(".award-entry").first()).toContainText("Razsvetljenje (Vse Mlečne ceste vodijo v Rakov Škocjan)");
  await expect(page.locator(".award-entry").last()).toContainText("Cerkniško polje");
  await expect(page.locator(".award-entry").last()).toContainText("From Above category");
  await expect(page.locator(".award-entry").last()).toContainText("overall winner");
  await expect(page.locator(".award-entry").last()).toContainText("seasoned with grains of truth");
  await expect(page.locator('.award-entry').first().locator('.award-entry__archive')).toHaveAttribute("href", "https://kafol.net/ng/2023.html");
  await expect(page.locator('.award-entry').last().locator('.award-entry__archive')).toHaveAttribute("href", "https://kafol.net/ng/2022.html");
  const awardContentOrder = await page.locator(".award-entry").evaluateAll((items) => items.map((item) => {
    const copy = item.querySelector(".award-entry__copy").getBoundingClientRect();
    const image = item.querySelector(".award-entry__image").getBoundingClientRect();
    return copy.bottom <= image.top;
  }));
  expect(awardContentOrder).toEqual([true, true]);
  const awardImageCenters = await page.locator(".award-entry__image").evaluateAll((items) => items.map((item) => {
    const bounds = item.getBoundingClientRect();
    return bounds.left + (bounds.width / 2);
  }));
  for (const center of awardImageCenters) expect(center).toBeCloseTo(page.viewportSize().width / 2, 0);
  await expectVisibleTextFloor(page);
  await page.screenshot({ path: testInfo.outputPath("award-gallery.png"), fullPage: true });

  await page.goto("/work/from-above/");

  await expect(page.locator("h1")).toHaveText("From Above");
  await expect(page.locator(".gallery-tile")).toHaveCount(11);
  await expect(page.locator('.gallery-categories a[aria-current="page"]')).toHaveText("From Above");
  await expect(page.locator('a[href*="blog.kafol.net"]')).toHaveCount(0);

  const galleryHeroEdges = await page.locator(".gallery-hero, .gallery-hero__shade, .gallery-categories").evaluateAll((items) => items.map((item) => {
    const bounds = item.getBoundingClientRect();
    return { top: bounds.top, bottom: bounds.bottom };
  }));
  expect(Math.abs(galleryHeroEdges[0].bottom - galleryHeroEdges[1].bottom)).toBeLessThan(0.1);
  expect(Math.abs(galleryHeroEdges[0].bottom - galleryHeroEdges[2].top)).toBeLessThan(0.1);
  await expect(page.locator(".gallery-hero")).toHaveCSS("border-bottom-width", "0px");
  await expectVisibleTextFloor(page);

  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(horizontalOverflow).toBe(false);

  const firstTile = page.locator(".gallery-tile").first();
  await firstTile.click();
  await expect(page.locator("[data-lightbox]")).toBeVisible();
  await expect(page.locator("[data-lightbox-image]")).toHaveAttribute("src", /\/assets\/images\/featured\/full\//);
  await page.locator("[data-lightbox-close]").click();
  await expect(page.locator("[data-lightbox]")).not.toBeVisible();

  await page.screenshot({ path: testInfo.outputPath("gallery.png"), fullPage: false });
});

test("renders local press archive pages with publisher links and readable scans", async ({ page }) => {
  await page.goto("/press/ce-se-hoces-umakniti-gres-gor-ali-pa-dol/");
  await expect(page.locator("h1")).toHaveText("Če se hočeš umakniti, greš gor ali pa dol");
  await expect(page.locator(".press-detail__meta")).toContainText("neDelo");
  await expect(page.locator(".press-detail__meta")).toContainText("October 21, 2023");
  await expect(page.locator(".press-detail__source")).toHaveAttribute("href", "https://www.delo.si/nedelo/ce-se-hoces-umakniti-gres-gor-ali-pa-dol");
  await expect(page.locator('.press-detail__gallery img[src="/assets/images/press-nedelo.jpg"]')).toBeVisible();
  await expect(page.locator(".press-detail__back")).toHaveAttribute("href", "/press/");

  await page.goto("/press/zan-kafol-od-zgoraj-od-blizu/");
  await expect(page.locator("h1")).toHaveText("Žan Kafol: od zgoraj, od blizu");
  await expect(page.locator(".press-detail__meta")).toContainText("November 2022");
  await expect(page.locator(".press-detail__meta")).toContainText("Issue 134, page 20");
  await expect(page.locator(".press-detail__source")).toHaveAttribute("href", /Prepih%20November%2021c-11-22%20WEB\.pdf$/);
  await expect(page.locator('.press-detail__scan img[src="/assets/images/press-prepih-2022-article.jpg"]')).toBeVisible();

  await page.goto("/press/na-soncni-strani/");
  await expect(page.locator(".press-detail__summary")).toContainText("focused entirely on paragliding");
  await expect(page.locator(".press-detail__summary")).not.toContainText(/photography|karst/i);

  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(horizontalOverflow).toBe(false);
});

test("renders local video, award, and Nikon landing pages", async ({ page }) => {
  await page.goto("/press/fotografija-postojne-iz-zraka-in-pod-zemljo/");
  await expect(page.locator("h1")).toHaveText("Fotografija Postojne iz zraka in pod zemljo");
  await expect(page.locator('.press-detail__video iframe')).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/TYeM4MJ5kCQ");
  await expect(page.locator('.press-detail__source[href*="youtube.com/watch?v=TYeM4MJ5kCQ"]')).toBeVisible();

  await page.goto("/featured/mayors-award-postojna-2024/");
  await expect(page).toHaveTitle("Mayor's Award, Postojna, 2024 — Municipality of Postojna");
  await expect(page.locator("h1")).toHaveText("Mayor's Award, Postojna, 2024");
  await expect(page.locator(".press-detail__back")).toHaveText("← Featured & awarded");
  await expect(page.locator(".press-detail__summary")).toContainText("promotion of the Municipality of Postojna");
  await expect(page.locator('img[src="/assets/images/feature-mayors-award-postojna-2024.jpg"]')).toBeVisible();

  await page.goto("/featured/i-am-nikon-jaz-sem-raketa/");
  await expect(page.locator("h1")).toHaveText("I AM Nikon — Jaz sem Raketa");
  await expect(page.locator(".press-detail__meta")).toContainText("Second place, 2010");
  await expect(page.locator(".press-detail__gallery img")).toHaveCount(2);
  await expect(page.locator(".press-detail__gallery figcaption").first()).toContainText("I Am a Rocket");

  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(horizontalOverflow).toBe(false);
});

test("renders the migrated journal archive and canonical post pages", async ({ page }, testInfo) => {
  await page.goto("/blog/");
  await expect(page.locator("html")).toHaveAttribute("lang", "sl");
  await expect(page.locator("h1")).toContainText("Fotografske zgodbe");
  await expect(page.locator(".blog-card")).toHaveCount(11);
  await expect(page.locator(".blog-card").first()).toContainText("Martin Strel preplava Planinsko polje");
  await expect(page.locator(".blog-card").first().locator("img")).toHaveAttribute("src", /martin-strel\/20261128-_MG_2028\.jpg/);
  await expect(page.locator('.blog-pagination a[href="/blog/page/2/"]')).toBeVisible();
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/en/blog/");
  if (testInfo.project.name === "mobile") {
    await page.locator(".menu-toggle").click();
    await expect(page.locator(".language-switch")).toBeVisible();
    await page.locator(".menu-toggle").click();
  } else {
    await expect(page.locator(".language-switch")).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath("journal-archive.png"), fullPage: true });

  await page.goto("/blog/page/18/");
  await expect(page.locator(".blog-card")).toHaveCount(11);
  await expect(page.locator(".blog-pagination")).toContainText("Stran 18 / 18");

  await page.goto("/en/blog/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("h1")).toContainText("Photo stories from");
  await expect(page.locator(".blog-card").first()).toContainText("Martin Strel Swims Across Planinsko Polje");
  await expect(page.locator('.blog-card a[href^="/en/"]')).toHaveCount(11);
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/blog/");

  await page.goto("/2026/08/no-time-to-pose-planinska-jama.html");
  await expect(page.locator("html")).toHaveAttribute("lang", "sl");
  await expect(page.locator("h1")).toHaveText("Planinska jama: tehnično delo brez časa za poziranje");
  await expect(page.locator(".photo-story-gallery figure")).toHaveCount(25);
  await expect(page.locator(".photo-story-figure")).toHaveCount(2);
  await expect(page.locator('.photo-story-figure--map img[src$="lokacija-nacrt.jpg"]')).toBeVisible();
  await expect(page.locator(".post-copy")).toContainText("Sebastjan Gantar");
  await expect(page.locator(".post-copy")).toContainText("Cyril Mayaud");
  await expect(page.locator(".newsletter-cta--article")).toBeVisible();
  await expect(page.locator(".newsletter-cta--article a")).toHaveAttribute("href", "https://kafol.net/newsletter/?lang=sl");
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/en/2026/08/no-time-to-pose-planinska-jama.html");

  await page.goto("/en/2026/08/no-time-to-pose-planinska-jama.html");
  await expect(page.locator("h1")).toHaveText("Planina Cave: Technical Work, No Time to Pose");
  await expect(page.locator(".post-copy img[data-url]")).toHaveCount(27);
  await expect(page.locator(".newsletter-cta--article")).toContainText("Keep up with new photo stories");
  await expect(page.locator(".newsletter-cta--article a")).toHaveAttribute("href", "https://kafol.net/newsletter/?lang=en");

  await page.goto("/2026/08/crescent-sun-vremscica.html");
  await expect(page.locator("html")).toHaveAttribute("lang", "sl");
  await expect(page.locator("h1")).toHaveText("Srpasto Sonce 🌒");
  await expect(page.locator(".eclipse-gallery figure")).toHaveCount(8);
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/en/2026/08/crescent-sun-vremscica.html");

  await page.goto("/2023/10/druga-zmaga-na-national-geographic.html");
  await expect(page.locator("html")).toHaveAttribute("lang", "sl");
  await expect(page.locator("h1")).toHaveText("Druga zmaga na National Geographic");
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/en/2023/10/druga-zmaga-na-national-geographic.html");
  await expect(page.locator(".post-copy")).toBeVisible();
  expect(await page.locator(".tiled-gallery__item").count()).toBeGreaterThan(0);
  await expectVisibleTextFloor(page);

  const slGalleryImage = page.locator('.post-copy img[role="button"]').first();
  await expect(slGalleryImage).toHaveAttribute("aria-label", /Odpri fotografijo 1 od \d+ v celozaslonskem pogledu/);
  await slGalleryImage.click();
  await expect(page.locator(".post-lightbox")).toBeVisible();
  await expect(page.locator(".post-lightbox")).toHaveAttribute("aria-label", "Pregledovalnik fotografij");
  await expect(page.locator(".post-lightbox__close")).toHaveText("Zapri");
  await expect(page.locator(".post-lightbox__nav--previous")).toHaveAttribute("aria-label", "Prejšnja fotografija");
  await expect(page.locator(".post-lightbox__nav--next")).toHaveAttribute("aria-label", "Naslednja fotografija");
  await page.locator(".post-lightbox__close").click();
  await expect(page.locator(".post-lightbox")).not.toBeVisible();

  await page.goto("/en/2023/10/druga-zmaga-na-national-geographic.html");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("h1")).toHaveText("Second National Geographic Win");
  await expect(page.locator(".language-switch")).toHaveAttribute("href", "/2023/10/druga-zmaga-na-national-geographic.html");
  await expect(page.locator('.post-copy img[role="button"]').first()).toHaveAttribute("aria-label", /Open photograph 1 of \d+ in full-screen view/);

  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(horizontalOverflow).toBe(false);
  await page.screenshot({ path: testInfo.outputPath("journal-post.png"), fullPage: true });
});

test("headshot loads cleanly and restores color on hover-capable screens", async ({ page }, testInfo) => {
  await page.goto("/");
  const portrait = page.locator(".about__portrait img");
  await portrait.scrollIntoViewIfNeeded();
  await expect.poll(() => portrait.evaluate((image) => image.complete && image.naturalWidth > 0)).toBe(true);
  await expect(portrait).toBeVisible();
  expect((await portrait.boundingBox()).height).toBeGreaterThan(100);
  await expect(portrait).toHaveCSS("filter", "grayscale(1)");
  if (testInfo.project.name === "mobile") return;
  await expect(page.locator(".about__portrait")).toHaveClass(/is-visible/);
  await page.waitForTimeout(750);
  const frameBefore = await page.locator(".about__portrait").evaluate((frame) => {
    const bounds = frame.getBoundingClientRect();
    return { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height };
  });
  if ((await page.viewportSize()).width > 900) {
    const imageBefore = await portrait.evaluate((image) => {
      const bounds = image.getBoundingClientRect();
      return { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height };
    });
    expect(Math.abs(imageBefore.left - frameBefore.left)).toBeLessThan(1);
    expect(Math.abs(imageBefore.top - frameBefore.top)).toBeLessThan(1);
    expect(Math.abs(imageBefore.width - frameBefore.width)).toBeLessThan(1);
    expect(Math.abs(imageBefore.height - frameBefore.height)).toBeLessThan(1);
  }
  await portrait.hover();
  await expect(portrait).toHaveCSS("filter", "grayscale(0)");
  const transform = await portrait.evaluate((image) => getComputedStyle(image).transform);
  expect(transform).not.toBe("none");
  const frameAfter = await page.locator(".about__portrait").evaluate((frame) => {
    const bounds = frame.getBoundingClientRect();
    return { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height };
  });
  expect(frameAfter).toEqual(frameBefore);
});

test("mobile navigation opens, links remain usable, and closes with Escape", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Mobile navigation only applies to the mobile project");
  await page.goto("/");

  const menu = page.locator(".menu-toggle");
  const languageSwitch = page.locator(".site-header > .language-switch");
  await expect(menu).toBeVisible();
  await expect(languageSwitch).toBeVisible();
  await expect(page.locator("#site-nav .language-switch")).toHaveCount(0);
  const headerAlignment = await page.locator(".site-header").evaluate((header) => {
    const top = (element) => {
      const bounds = element.getBoundingClientRect();
      return bounds.top;
    };
    return {
      header: top(header),
      brand: top(header.querySelector(".brand")),
      language: top(header.querySelector(".language-switch")),
      menu: top(header.querySelector(".menu-toggle"))
    };
  });
  expect(Math.abs(headerAlignment.header - headerAlignment.brand)).toBeLessThan(1);
  expect(Math.abs(headerAlignment.header - headerAlignment.language)).toBeLessThan(1);
  expect(Math.abs(headerAlignment.header - headerAlignment.menu)).toBeLessThan(1);
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#site-nav")).toHaveClass(/is-open/);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");

  await page.screenshot({ path: testInfo.outputPath("mobile-hero.png"), fullPage: false });
});

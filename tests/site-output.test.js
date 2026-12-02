"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const posts = require("../src/_data/wordpressPosts.json");
const blogPostsByLanguage = require("../src/_data/blogPostsByLanguage");
const pressFeatures = require("../src/_data/pressFeatures");
const featurePages = require("../src/_data/featurePages");
const galleryPages = require("../src/_data/galleryPages");
const pressPages = require("../src/_data/pressPages");
const featuredPageVariants = require("../src/_data/featuredPageVariants");
const wordpressArchives = require("../src/_data/wordpressArchives");
const blogArchivePages = require("../src/_data/blogArchivePages");
const site = require("../src/_data/site");

const ROOT = path.resolve(__dirname, "..");
const OUTPUT = path.resolve(ROOT, process.env.SITE_OUTPUT || "_site");

function outputPath(urlPath) {
  const cleanPath = urlPath.split(/[?#]/, 1)[0];
  const relativePath = cleanPath.replace(/^\/+/, "");
  if (relativePath.endsWith("/")) return path.join(OUTPUT, relativePath, "index.html");
  return path.join(OUTPUT, relativePath);
}

function collectHtml(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectHtml(entryPath);
    return entry.name.endsWith(".html") ? [entryPath] : [];
  });
}

function anchorUrls(html) {
  return [...html.matchAll(/<a\b[^>]*\bhref=(['"])(.*?)\1/gi)].map((match) => match[2]
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&"));
}

test("renders the chronological neighbours and every category on all story pages", () => {
  for (const lang of ["en", "sl"]) {
    const ordered = [...blogPostsByLanguage[lang]].sort((left, right) => new Date(right.date) - new Date(left.date));
    const blogRoot = lang === "en" ? "/en/blog/" : "/blog/";
    ordered.forEach((post, index) => {
      const html = fs.readFileSync(outputPath(post.permalink), "utf8");
      const navigation = html.match(/<nav class="article-pagination shell"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
      assert.ok(navigation, `Missing story navigation: ${post.permalink}`);
      const expected = [ordered[index - 1]?.permalink, blogRoot, ordered[index + 1]?.permalink].filter(Boolean);
      assert.deepEqual(anchorUrls(navigation), expected, `Wrong rendered neighbours: ${post.permalink}`);
      const meta = html.match(/<div class="article-header__meta">([\s\S]*?)<\/div>/)?.[1];
      assert.ok(meta, `Missing story metadata: ${post.permalink}`);
      assert.deepEqual(anchorUrls(meta), post.categories.map((term) => `${lang === "en" ? "/en" : ""}/category/${term.slug}/`), `Wrong rendered categories: ${post.permalink}`);
      assert.ok(anchorUrls(html).includes(post.alternateUrl), `Missing language switch: ${post.permalink}`);
      assert.equal(blogPostsByLanguage.all.find((other) => other.permalink === post.alternateUrl)?.alternateUrl, post.permalink);
    });
  }
});

test("renders exact archive membership, pagination, and reciprocal language switches", () => {
  const pages = [...blogArchivePages, ...wordpressArchives];
  const byUrl = new Map(pages.map((page) => [page.canonicalPath, page]));
  const groups = new Map();
  for (const page of pages) {
    const key = `${page.lang}:${page.key ?? "journal"}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(page);
    const html = fs.readFileSync(outputPath(page.canonicalPath), "utf8");
    const links = [...html.matchAll(/<article class="blog-card[^"]*">[\s\S]*?<a href="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(links, page.posts.map((post) => post.permalink), `Wrong rendered archive: ${page.canonicalPath}`);
    assert.equal(byUrl.get(page.alternateUrl)?.alternateUrl, page.canonicalPath, `Nonreciprocal language switch: ${page.canonicalPath}`);
    assert.ok(anchorUrls(html).includes(page.alternateUrl));
    const navigation = html.match(/<nav class="blog-pagination"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    if (page.totalPosts) {
      assert.ok(navigation, `Missing pagination: ${page.canonicalPath}`);
      assert.deepEqual(anchorUrls(navigation), [page.previousUrl, page.nextUrl].filter(Boolean), `Wrong rendered pagination: ${page.canonicalPath}`);
    }
  }
  for (const group of groups.values()) {
    group.sort((left, right) => left.pageNumber - right.pageNumber);
    assert.equal(group.length, group[0].pageCount);
    const posts = group.flatMap((page) => page.posts);
    assert.equal(posts.length, group[0].totalPosts);
    assert.equal(new Set(posts.map((post) => post.permalink)).size, posts.length);
    group.forEach((page, index) => {
      assert.equal(page.previousUrl, group[index - 1]?.canonicalPath ?? null);
      assert.equal(page.nextUrl, group[index + 1]?.canonicalPath ?? null);
    });
    for (let index = 1; index < posts.length; index += 1) {
      assert.ok(new Date(posts[index - 1].date) >= new Date(posts[index].date), `Unordered archive: ${group[0].canonicalPath}`);
    }
  }
});

test("all internal anchor destinations and fragments resolve throughout the generated site", () => {
  const cache = new Map();
  const targets = new Map();
  const fragmentIds = new Map();
  function htmlAt(file) {
    if (!cache.has(file)) cache.set(file, fs.readFileSync(file, "utf8"));
    return cache.get(file);
  }
  for (const file of collectHtml(OUTPUT)) {
    if (file.endsWith(`${path.sep}feed${path.sep}index.html`)) continue;
    const route = `/${path.relative(OUTPUT, file).split(path.sep).join("/")}`.replace(/index\.html$/, "");
    for (const href of anchorUrls(htmlAt(file))) {
      const url = new URL(href, `https://foto.kafol.net${route}`);
      if (!["http:", "https:"].includes(url.protocol) || url.hostname !== "foto.kafol.net") continue;
      if (!targets.has(url.pathname)) {
        let target = path.join(OUTPUT, decodeURIComponent(url.pathname));
        assert.ok(fs.existsSync(target), `Broken link ${href} in ${route}`);
        if (fs.statSync(target).isDirectory()) target = path.join(target, "index.html");
        assert.ok(fs.existsSync(target), `Missing index for ${href} in ${route}`);
        targets.set(url.pathname, target);
      }
      const target = targets.get(url.pathname);
      if (url.hash && target.endsWith(".html")) {
        if (!fragmentIds.has(target)) {
          fragmentIds.set(target, new Set([...htmlAt(target).matchAll(/\b(?:id|name)=(['"])(.*?)\1/g)].map((match) => match[2])));
        }
        assert.ok(fragmentIds.get(target).has(decodeURIComponent(url.hash.slice(1))), `Broken fragment ${href} in ${route}`);
      }
    }
  }
});

test("builds every legacy WordPress permalink, English counterpart, and bilingual archive page", () => {
  assert.ok(fs.existsSync(OUTPUT), `Missing site output: ${OUTPUT}`);
  assert.equal(posts.length, 194);

  posts.forEach((post) => {
    assert.ok(fs.existsSync(outputPath(post.permalink)), `Missing post route: ${post.permalink}`);
    assert.ok(fs.existsSync(outputPath(`/en${post.permalink}`)), `Missing English post route: /en${post.permalink}`);
  });

  for (const [lang, root] of [["sl", "blog"], ["en", "en/blog"]]) {
    const languagePosts = blogPostsByLanguage[lang];
    const archivePages = Math.ceil(languagePosts.length / 11);
    const archiveDirectory = path.join(OUTPUT, ...root.split("/"));
    assert.equal(languagePosts.length, 198);
    assert.equal(archivePages, 18);
    assert.ok(fs.existsSync(path.join(archiveDirectory, "index.html")));
    for (let page = 2; page <= archivePages; page += 1) {
      assert.ok(fs.existsSync(path.join(archiveDirectory, "page", String(page), "index.html")), `Missing ${lang} blog page ${page}`);
    }

    const firstArchiveHtml = fs.readFileSync(path.join(archiveDirectory, "index.html"), "utf8");
    const archiveHtml = [
      firstArchiveHtml,
      ...Array.from({ length: archivePages - 1 }, (_, index) => (
        fs.readFileSync(path.join(archiveDirectory, "page", String(index + 2), "index.html"), "utf8")
      ))
    ].join("\n");
    const archiveLinks = [...archiveHtml.matchAll(/<article class="blog-card[^"]*">[\s\S]*?<a href="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(archiveLinks.length, languagePosts.length);
    assert.deepEqual(new Set(archiveLinks), new Set(languagePosts.map((post) => post.permalink)));
    assert.equal((firstArchiveHtml.match(/<article class="blog-card/g) || []).length, 11);
    assert.match(firstArchiveHtml, new RegExp(`href="${lang === "en" ? "\\/en" : ""}\\/2026\\/08\\/no-time-to-pose-planinska-jama\\.html"`));
    assert.match(firstArchiveHtml, new RegExp(`href="${lang === "en" ? "\\/en" : ""}\\/2026\\/08\\/crescent-sun-vremscica\\.html"`));
    assert.match(firstArchiveHtml, /src="\/assets\/blog\/2026\/08\/planinska-jama\/20260813-IMG_1131\.jpg"/);

    const lastArchiveHtml = fs.readFileSync(path.join(archiveDirectory, "page", String(archivePages), "index.html"), "utf8");
    assert.equal((lastArchiveHtml.match(/<article class="blog-card/g) || []).length, 11);
  }
});

test("publishes the Postojna microplastics story throughout both language editions", () => {
  const sitemap = fs.readFileSync(outputPath("/sitemap.xml"), "utf8");
  for (const lang of ["sl", "en"]) {
    const prefix = lang === "en" ? "/en" : "";
    const post = blogPostsByLanguage[lang].find((entry) => entry.id === "microplastics-postojna-cave");
    const html = fs.readFileSync(outputPath(post.permalink), "utf8");
    const article = html.match(/<div class="post-copy shell">([\s\S]*?)<\/main>/)[1];
    assert.equal((article.match(/<img\b/g) || []).length, 22);
    assert.ok(html.includes(`href="${post.alternateUrl}"`));
    assert.ok(html.includes('href="https://www.primorski.eu/trzaska/po-kateri-poti-mikroplastika-prihaja-v-krasko-podzemlje-LX2257379"'));
    assert.ok(html.includes("postojna-cave-monitoring-map.jpg"));
    assert.doesNotMatch(html, /_tmp_new_post|\.docx|word\/media/);
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const blogPosting = schema["@graph"].find((entry) => entry["@type"] === "BlogPosting");
    assert.ok(blogPosting.keywords.includes(lang === "sl" ? "mikroplastika" : "Microplastics"));
    for (const imageTag of article.matchAll(/<img\b[^>]*>/g)) {
      const source = imageTag[0].match(/\bsrc="([^"]+)"/)[1];
      const full = imageTag[0].match(/\bdata-url="([^"]+)"/)[1];
      for (const imagePath of [source, full]) assert.ok(fs.existsSync(outputPath(imagePath)), `Missing image ${imagePath}`);
      const srcset = imageTag[0].match(/\bsrcset="([^"]+)"/)?.[1];
      for (const candidate of srcset?.split(",") || []) {
        assert.ok(fs.existsSync(outputPath(candidate.trim().split(/\s+/)[0])));
      }
    }
    const home = fs.readFileSync(outputPath(lang === "en" ? "/index.html" : "/sl/"), "utf8");
    assert.ok(home.includes(`href="${post.permalink}"`));
    const archives = [
      `${prefix}/blog/`, `${prefix}/author/zan/`, `${prefix}/2026/`, `${prefix}/2026/09/`,
      ...post.categories.map((term) => `${prefix}/category/${term.slug}/`),
      ...post.tags.map((term) => `${prefix}/tag/${term.slug}/`)
    ];
    for (const archive of archives) {
      assert.ok(fs.readFileSync(outputPath(archive), "utf8").includes(`href="${post.permalink}"`), `Missing story in ${archive}`);
      const mainFeed = archive.endsWith("/blog/");
      const feed = mainFeed ? `${archive}feed.xml` : wordpressArchives.find((page) => page.canonicalPath === archive).feedUrl;
      const xml = fs.readFileSync(outputPath(feed), "utf8");
      const feedPost = mainFeed ? post : blogPostsByLanguage.sl.find((entry) => entry.id === post.id);
      assert.ok(xml.includes(`<id>https://foto.kafol.net${feedPost.permalink}</id>`), `Missing story in ${feed}`);
    }
    assert.ok(sitemap.includes(`<loc>https://foto.kafol.net${post.permalink}</loc>`));
  }
  const rss = fs.readFileSync(outputPath("/feed/"), "utf8");
  assert.equal(rss.match(/<item>[\s\S]*?<link>([^<]+)<\/link>/)[1], "https://foto.kafol.net/2026/11/martin-strel-planinsko-polje.html");
});

test("builds WordPress taxonomy, author, date, pagination, and feed archives", () => {
  const archivePages = wordpressArchives;
  assert.ok(archivePages.length > 0);
  archivePages.forEach((archivePage) => {
    assert.ok(fs.existsSync(outputPath(archivePage.canonicalPath)), `Missing archive route: ${archivePage.canonicalPath}`);
  });
  wordpressArchives.feeds.forEach((feed) => {
    assert.ok(fs.existsSync(outputPath(`${feed.archiveUrl}feed/`)), `Missing archive feed: ${feed.archiveUrl}feed/`);
  });

  [
    "/category/zivali/",
    "/category/jame/",
    "/category/voda/",
    "/category/panorame/",
    "/category/sport/",
    "/tag/jama/",
    "/tag/jame/",
    "/tag/potapljanje/",
    "/tag/vranja-jama/",
    "/author/zan/",
    "/category/soncev-mrk/",
    "/en/category/solar-eclipse/",
    "/2026/",
    "/2026/08/",
    "/2021/",
    "/2021/05/"
  ].forEach((route) => assert.ok(fs.existsSync(outputPath(route)), `Missing WordPress index route: ${route}`));

  const category = fs.readFileSync(outputPath("/category/zivali/"), "utf8");
  const tag = fs.readFileSync(outputPath("/tag/vranja-jama/"), "utf8");
  const authoredCategory = fs.readFileSync(outputPath("/category/soncev-mrk/"), "utf8");
  const authoredCategoryEnglish = fs.readFileSync(outputPath("/en/category/solar-eclipse/"), "utf8");
  const author = fs.readFileSync(outputPath("/author/zan/"), "utf8");
  const zanAuthor = wordpressArchives.find((page) => page.lang === "sl" && page.canonicalPath === "/author/zan/");
  assert.ok(zanAuthor, "Missing Slovenian zan author archive descriptor");
  assert.equal(zanAuthor.totalPosts, blogPostsByLanguage.sl.length);
  assert.equal(zanAuthor.pageCount, Math.ceil(blogPostsByLanguage.sl.length / wordpressArchives.PAGE_SIZE));
  assert.match(category, /<title>Kategorija: Živali — Žan Kafol<\/title>/);
  assert.match(tag, /<title>Oznaka: vranja jama — Žan Kafol<\/title>/);
  assert.match(authoredCategory, /<title>Kategorija: Sončev mrk — Žan Kafol<\/title>/);
  assert.match(authoredCategoryEnglish, /<title>Category: Solar eclipse — Žan Kafol<\/title>/);
  assert.match(category, /href="\/2021\/04\/caplje-in-storklje-planinskega-polja\.html"/);
  assert.match(tag, /href="\/2021\/05\/vranja-jama\.html"/);
  assert.match(fs.readFileSync(outputPath("/category/jame/"), "utf8"), /href="\/2026\/08\/no-time-to-pose-planinska-jama\.html"/);
  assert.match(fs.readFileSync(outputPath("/category/voda/"), "utf8"), /href="\/2026\/08\/no-time-to-pose-planinska-jama\.html"/);
  assert.match(fs.readFileSync(outputPath("/2026/08/no-time-to-pose-planinska-jama.html"), "utf8"), /href="\/category\/jamsko-potapljanje\/">Jamsko potapljanje<\/a>/);
  assert.match(fs.readFileSync(outputPath("/en/2026/08/no-time-to-pose-planinska-jama.html"), "utf8"), /href="\/en\/category\/cave-diving\/">Cave diving<\/a>/);
  assert.match(fs.readFileSync(outputPath("/tag/jame/"), "utf8"), /href="\/2026\/08\/no-time-to-pose-planinska-jama\.html"/);
  assert.match(fs.readFileSync(outputPath("/tag/potapljanje/"), "utf8"), /href="\/2026\/08\/no-time-to-pose-planinska-jama\.html"/);
  assert.match(authoredCategory, /href="\/2026\/08\/crescent-sun-vremscica\.html"/);
  assert.match(authoredCategoryEnglish, /href="\/en\/2026\/08\/crescent-sun-vremscica\.html"/);
  assert.match(author, /href="\/2026\/08\/no-time-to-pose-planinska-jama\.html"/);
  assert.ok(fs.existsSync(outputPath("/category/zivali/feed/")), "Missing category Atom feed");
  assert.ok(fs.existsSync(outputPath("/tag/jame/feed/")), "Missing tag Atom feed");
  assert.ok(fs.existsSync(outputPath("/category/soncev-mrk/feed/")), "Missing authored category Atom feed");
});

test("keeps homepage journal links and the National Geographic route canonical", () => {
  const homepage = fs.readFileSync(path.join(OUTPUT, "index.html"), "utf8");
  const expectedHomepagePosts = [
    "/en/2026/11/martin-strel-planinsko-polje.html",
    "/en/2026/09/microplastics-postojna-cave.html",
    "/en/2026/08/no-time-to-pose-planinska-jama.html"
  ];

  expectedHomepagePosts.forEach((permalink) => assert.match(homepage, new RegExp(`href="${permalink.replaceAll("/", "\\/")}"`)));
  assert.match(homepage, /id="journal-title"><a href="\/en\/blog\/">Blog posts<\/a>/);
  assert.doesNotMatch(homepage, /href="\/2023\/12\/letenje-nad-trzaskim-zalivom\.html"/);
  assert.doesNotMatch(homepage, /Nikon Z6II|Nikon Z 6_2|href="\/work\/[^"]*#/i);
  assert.match(homepage, /<cite><a href="\/press\/ce-se-hoces-umakniti-gres-gor-ali-pa-dol\/">Žan Kafol, neDelo, 2023<\/a><\/cite>/);
  assert.doesNotMatch(homepage, /<cite><a href="\/assets\/images\/press-nedelo\.jpg"/);

  const natGeoPath = path.join(OUTPUT, "2023", "10", "druga-zmaga-na-national-geographic.html");
  const natGeo = fs.readFileSync(natGeoPath, "utf8");
  assert.match(natGeo, /<html lang="sl">/);
  assert.match(natGeo, /Druga zmaga na National Geographic/);
  assert.match(natGeo, /\/assets\/blog\//);
});

test("builds local landing pages for every featured and press card", () => {
  assert.equal(site.press.filter((item) => /^https?:/.test(item.url)).length, 0);
  assert.equal(site.features.filter((item) => /^https?:/.test(item.url)).length, 0);
  assert.equal(site.press.filter((item) => !item.description).length, 0);

  const archivePath = outputPath("/press/");
  assert.ok(fs.existsSync(archivePath), "Missing complete press archive");
  const archiveHtml = fs.readFileSync(archivePath, "utf8");
  assert.equal((archiveHtml.match(/<article class="press-archive-card">/g) || []).length, site.press.length);
  assert.match(archiveHtml, /href="\/press\/na-soncni-strani\/"/);
  assert.match(archiveHtml, /focused entirely on paragliding/);
  assert.doesNotMatch(archiveHtml, /Na sončni strani about photography|Na sončni strani about[^<]*karst/i);

  [...pressFeatures, ...featurePages].forEach((item) => {
    assert.ok(fs.existsSync(outputPath(item.permalink)), `Missing landing page: ${item.permalink}`);
  });

  const videoPage = fs.readFileSync(outputPath("/press/fotografija-postojne-iz-zraka-in-pod-zemljo/"), "utf8");
  assert.match(videoPage, /youtube-nocookie\.com\/embed\/TYeM4MJ5kCQ/);

  const nikonPage = fs.readFileSync(outputPath("/featured/i-am-nikon-jaz-sem-raketa/"), "utf8");
  assert.match(nikonPage, /Second place, 2010/);
  assert.match(nikonPage, /feature-i-am-nikon-jaz-sem-raketa\.jpg/);
  assert.match(nikonPage, /feature-i-am-nikon-series-6816\.jpg/);

  const mayorPage = fs.readFileSync(outputPath("/featured/mayors-award-postojna-2024/"), "utf8");
  assert.match(mayorPage, /Mayor Igor Marentič/);
});

test("builds the complete Slovenian non-blog route tree with reciprocal language links", () => {
  const slHomepagePath = outputPath("/sl/");
  assert.ok(fs.existsSync(slHomepagePath), "Missing Slovenian homepage");

  [...galleryPages, ...pressPages, ...featuredPageVariants].forEach((page) => {
    assert.ok(fs.existsSync(outputPath(page.permalink)), `Missing localized page: ${page.permalink}`);
    const html = fs.readFileSync(outputPath(page.permalink), "utf8");
    assert.match(html, new RegExp(`href="${page.alternateUrl.replaceAll("/", "\\/")}"`));
  });

  const homepage = fs.readFileSync(slHomepagePath, "utf8");
  assert.match(homepage, /<html lang="sl">/);
  assert.match(homepage, /Zračna in jamska<br>fotografija/);
  assert.match(homepage, /href="\/" hreflang="en"/);
  assert.match(homepage, /href="\/sl\/work\/award-winning\/"/);
  assert.match(homepage, /href="\/2026\/09\/microplastics-postojna-cave\.html"/);
  assert.match(homepage, /href="\/2026\/11\/martin-strel-planinsko-polje\.html"/);

  const awardPage = fs.readFileSync(outputPath("/sl/work/award-winning/"), "utf8");
  assert.match(awardPage, /Razsvetljenje \(Vse Mlečne ceste vodijo v Rakov Škocjan\)/);
  assert.match(awardPage, /Presihajoče Cerkniško jezero je fenomen kraških pojavov/);
});

test("does not double-encode HTML entities in titles, metadata, or interface copy", () => {
  const htmlFiles = collectHtml(OUTPUT);
  const doubleEncoded = /&amp;(?:amp|#39|quot|lt|gt);/;

  htmlFiles.forEach((htmlFile) => {
    const html = fs.readFileSync(htmlFile, "utf8");
    assert.doesNotMatch(html, doubleEncoded, `Double-encoded HTML entity in ${htmlFile}`);
  });

  const mayorPage = fs.readFileSync(outputPath("/featured/mayors-award-postojna-2024/"), "utf8");
  assert.match(mayorPage, /<title>Mayor&#39;s Award, Postojna, 2024 — Municipality of Postojna<\/title>/);
  assert.match(mayorPage, /← Featured &amp; awarded/);
});

test("keeps built internal post links and localized assets resolvable", () => {
  const htmlFiles = collectHtml(OUTPUT);
  const legacyHost = /(?:blog\.kafol\.net|\/wp-content\/uploads\/)/i;

  htmlFiles.forEach((htmlFile) => {
    const html = fs.readFileSync(htmlFile, "utf8");
    assert.doesNotMatch(html, legacyHost, `Legacy WordPress URL remains in ${htmlFile}`);
    for (const match of html.matchAll(/href="((?:\/en)?\/\d{4}\/\d{2}\/[^"#?]+\.html)(?:[#?][^"]*)?"/g)) {
      assert.ok(fs.existsSync(outputPath(match[1])), `Broken internal post link ${match[1]} in ${htmlFile}`);
    }

    for (const match of html.matchAll(/(?:href|src)="(\/assets\/[^"#?]+)(?:\?[^"#]*)?"/g)) {
      const assetPath = path.join(OUTPUT, decodeURI(match[1]).replace(/^\/+/, ""));
      assert.ok(fs.existsSync(assetPath), `Missing localized asset ${match[1]} in ${htmlFile}`);
    }
  });
});

test("renders migrated video blocks and avoids duplicate article leads", () => {
  const youtubePost = fs.readFileSync(outputPath("/2024/01/markov-spodmol.html"), "utf8");
  const tiktokPost = fs.readFileSync(outputPath("/2024/10/komet-tsuchinshan-atlas-c-2023-a3.html"), "utf8");
  const duplicateLeadPost = fs.readFileSync(outputPath("/2021/08/najdena-lippertova-jama.html"), "utf8");
  const standaloneLeadPost = fs.readFileSync(outputPath("/2025/10/koledar-2026.html"), "utf8");

  assert.match(youtubePost, /youtube-nocookie\.com\/embed\/jSSJV66OBHs/);
  assert.match(tiktokPost, /tiktok\.com\/player\/v1\/7428462808490134817/);
  assert.doesNotMatch(duplicateLeadPost, /<figure class="article-lead shell">/);
  assert.match(standaloneLeadPost, /<figure class="article-lead shell">/);
});

test("emits complete bilingual metadata, structured data, feeds, and crawl files", () => {
  const htmlFiles = collectHtml(OUTPUT).filter((htmlFile) => !htmlFile.endsWith(`${path.sep}feed${path.sep}index.html`));
  const htmlByCanonical = new Map();

  htmlFiles.forEach((htmlFile) => {
    const html = fs.readFileSync(htmlFile, "utf8");
    const canonical = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
    const description = html.match(/<meta name="description" content="([^"]*)">/)?.[1];
    const ogImage = html.match(/<meta property="og:image" content="([^"]+)">/)?.[1];
    const ogAlt = html.match(/<meta property="og:image:alt" content="([^"]*)">/)?.[1];
    assert.match(canonical || "", /^https:\/\/foto\.kafol\.net\//, `Missing absolute canonical in ${htmlFile}`);
    assert.ok(description?.trim(), `Missing description in ${htmlFile}`);
    assert.match(ogImage || "", /^https:\/\/foto\.kafol\.net\/assets\//, `Missing absolute OG image in ${htmlFile}`);
    assert.match(html, /<meta property="og:image:url" content="https:\/\/foto\.kafol\.net\/assets\//, `Missing OG image URL in ${htmlFile}`);
    assert.match(html, /<meta property="og:image:secure_url" content="https:\/\/foto\.kafol\.net\/assets\//, `Missing secure OG image URL in ${htmlFile}`);
    assert.ok(ogAlt?.trim(), `Missing OG image alt in ${htmlFile}`);
    assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
    assert.doesNotMatch(html, /&amp;(?:amp|#39|quot|lt|gt);/, `Double-encoded metadata in ${htmlFile}`);
    htmlByCanonical.set(canonical, html);

    const jsonLdBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.equal(jsonLdBlocks.length, 1, `Expected one JSON-LD block in ${htmlFile}`);
    assert.doesNotThrow(() => JSON.parse(jsonLdBlocks[0][1]), `Invalid JSON-LD in ${htmlFile}`);
  });

  for (const variant of blogPostsByLanguage.all) {
    const canonical = `https://foto.kafol.net${variant.permalink}`;
    const alternate = `https://foto.kafol.net${variant.alternateUrl}`;
    const html = htmlByCanonical.get(canonical);
    assert.ok(html, `Missing canonical variant ${canonical}`);
    assert.match(html, new RegExp(`<link rel="alternate" hreflang="${variant.lang}" href="${canonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">`));
    assert.match(html, new RegExp(`href="${alternate.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">`));
    const newsletterUrl = `https://kafol.net/newsletter/?lang=${variant.lang}`;
    assert.match(html, new RegExp(`<aside class="newsletter-cta newsletter-cta--article shell"[\\s\\S]*?href="${newsletterUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  }

  assert.ok(fs.existsSync(path.join(OUTPUT, "sitemap.xml")));
  assert.ok(fs.existsSync(path.join(OUTPUT, "robots.txt")));
  assert.ok(fs.existsSync(path.join(OUTPUT, "blog", "feed.xml")));
  assert.ok(fs.existsSync(path.join(OUTPUT, "en", "blog", "feed.xml")));
  assert.ok(fs.existsSync(path.join(OUTPUT, "feed", "index.html")));
  const wordpressFeed = fs.readFileSync(path.join(OUTPUT, "feed", "index.html"), "utf8");
  assert.match(wordpressFeed, /<rss version="2\.0"/);
  assert.match(wordpressFeed, /<atom:link href="https:\/\/foto\.kafol\.net\/feed\/" rel="self" type="application\/rss\+xml"/);
  assert.match(wordpressFeed, /<link>https:\/\/foto\.kafol\.net\/2026\/08\/crescent-sun-vremscica\.html<\/link>/);
  const sitemap = fs.readFileSync(path.join(OUTPUT, "sitemap.xml"), "utf8");
  assert.match(sitemap, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
  assert.match(sitemap, /<loc>https:\/\/foto\.kafol\.net\/2025\/10\/koledar-2026\.html<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/foto\.kafol\.net\/en\/2025\/10\/koledar-2026\.html<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/foto\.kafol\.net\/category\/zivali\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/foto\.kafol\.net\/tag\/vranja-jama\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/foto\.kafol\.net\/author\/zan\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/foto\.kafol\.net\/2021\/05\/<\/loc>/);
  assert.match(sitemap, /<image:loc>https:\/\/foto\.kafol\.net\/assets\/blog\//);
});

test("gives every article photograph localized descriptive alt text", () => {
  for (const post of blogPostsByLanguage.all) {
    const html = fs.readFileSync(outputPath(post.permalink), "utf8");
    const article = html.match(/<main id="main" class="article-main">([\s\S]*?)<\/main>/)?.[1] || "";
    const images = [...article.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
    assert.ok(images.length > 0, `No article image in ${post.permalink}`);
    images.forEach((tag) => {
      assert.match(tag, /\balt="[^"]*\p{L}[^"]*"/u, `Missing descriptive alt in ${post.permalink}: ${tag}`);
    });
  }
});

test("leaves empty alt text only on explicitly decorative or hidden images", () => {
  const socialIcon = /^\/assets\/images\/logo-(?:instagram|facebook|tiktok|youtube)\.svg$/;

  for (const htmlFile of collectHtml(OUTPUT)) {
    const html = fs.readFileSync(htmlFile, "utf8");
    for (const match of html.matchAll(/<img\b[^>]*>/g)) {
      const tag = match[0];
      const src = tag.match(/\bsrc="([^"]*)"/)?.[1] ?? "";
      const alt = tag.match(/\balt="([^"]*)"/)?.[1];
      assert.notEqual(alt, undefined, `Missing alt attribute in ${htmlFile}: ${tag}`);

      if (alt) continue;
      if (socialIcon.test(src)) {
        const before = html.slice(Math.max(0, match.index - 180), match.index);
        assert.match(before, /<a\b[^>]*aria-label="[^"]+"[^>]*>\s*$/, `Decorative social icon lacks a labelled link in ${htmlFile}`);
      } else if (!src) {
        assert.match(tag, /\bdata-lightbox-image\b/, `Unexpected empty image source in ${htmlFile}: ${tag}`);
      } else {
        const hero = html.match(/<div class="blog-hero__media" aria-hidden="true">\s*(<img\b[^>]*>)/)?.[1];
        assert.equal(tag, hero, `Unexpected empty alt text in ${htmlFile}: ${tag}`);
      }
    }
  }
});

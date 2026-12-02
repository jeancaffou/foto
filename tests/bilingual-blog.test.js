"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const posts = require("../src/_data/wordpressPosts.json");
const translations = require("../src/_data/wordpressPostTranslations");
const variants = require("../src/_data/blogPostVariants");
const blogPosts = require("../src/_data/blogPostsByLanguage");
const wordpressArchives = require("../src/_data/wordpressArchives");
const { applyTextTranslations, getTranslatableSegments } = require("../scripts/lib/blog-localization");

const SOURCE_PATH = path.resolve(__dirname, "../src/_data/wordpressPosts.json");
const SOURCE_SHA256 = "4bf6baf9595a8dde9c73638fb4124bc4d6bb85ec4f66a1e27dc2e70503c76b1e";

function mediaSources(content) {
  return [...String(content).matchAll(/<(?:img|iframe|video|source)\b[^>]*\b(?:src|poster)=["']([^"']+)["']/gi)]
    .map((match) => match[1]);
}

function markup(content) {
  return String(content).match(/<!--[\s\S]*?-->|<[^>]+>/g) || [];
}

test("keeps the committed WordPress source byte-for-byte unchanged", () => {
  const hash = crypto.createHash("sha256").update(fs.readFileSync(SOURCE_PATH)).digest("hex");
  assert.equal(hash, SOURCE_SHA256);
  assert.equal(posts.length, 194);
});

test("integrates authored posts with migrated posts through one bilingual blog index", () => {
  for (const lang of ["en", "sl"]) {
    assert.equal(blogPosts[lang].length, posts.length + 4);
    const authored = blogPosts[lang].filter((post) => post.sourceType === "authored");
    assert.equal(authored.length, 4, `Missing authored ${lang} posts`);
    const strel = authored.find((post) => post.id === "martin-strel-planinsko-polje");
    const postojna = authored.find((post) => post.id === "microplastics-postojna-cave");
    const planinska = authored.find((post) => post.id === "no-time-to-pose-planinska-jama");
    const eclipse = authored.find((post) => post.id === "crescent-sun-vremscica");
    assert.ok(planinska.content.includes("photo-story-gallery"));
    assert.ok(eclipse.content.includes("eclipse-gallery"));
    assert.equal(strel.newerUrl, null);
    assert.equal(strel.olderUrl, postojna.permalink);
    assert.equal(postojna.newerUrl, strel.permalink);
    assert.equal(postojna.olderUrl, planinska.permalink);
    assert.equal(planinska.newerUrl, postojna.permalink);
    assert.equal(planinska.olderUrl, eclipse.permalink);
    assert.equal(eclipse.newerUrl, planinska.permalink);
    assert.equal(eclipse.olderUrl, blogPosts[lang][4].permalink);
    assert.ok(blogPosts[lang].some((post) => post.sourceType === "wordpress" && post.newerUrl === eclipse.permalink));
  }
});

test("every story has reciprocal chronological neighbours with only two endpoints", () => {
  for (const lang of ["en", "sl"]) {
    const ordered = [...blogPosts[lang]].sort((left, right) => new Date(right.date) - new Date(left.date));
    const byUrl = new Map(ordered.map((post) => [post.permalink, post]));
    ordered.forEach((post, index) => {
      assert.equal(post.newerUrl, ordered[index - 1]?.permalink ?? null, `Wrong newer story: ${post.permalink}`);
      assert.equal(post.olderUrl, ordered[index + 1]?.permalink ?? null, `Wrong older story: ${post.permalink}`);
      if (post.newerUrl) assert.equal(byUrl.get(post.newerUrl).olderUrl, post.permalink);
      if (post.olderUrl) assert.equal(byUrl.get(post.olderUrl).newerUrl, post.permalink);
      assert.equal(byUrl.get(post.permalink).lang, lang);
    });
  }
});

test("every listed category and tag has an archive with exactly its declared posts", () => {
  for (const lang of ["en", "sl"]) {
    const prefix = lang === "en" ? "/en" : "";
    for (const [kind, property] of [["category", "categories"], ["tag", "tags"]]) {
      const expected = new Map();
      for (const post of blogPosts[lang]) {
        assert.ok(post.categories.length, `No categories: ${post.permalink}`);
        for (const term of post[property] ?? []) {
          const root = `${prefix}/${kind}/${term.slug}/`;
          if (!expected.has(root)) expected.set(root, []);
          expected.get(root).push(post.permalink);
        }
      }
      const actual = new Map();
      for (const page of wordpressArchives.filter((page) => page.lang === lang && page.kind === kind)) {
        const root = page.canonicalPath.replace(/page\/\d+\/$/, "");
        if (!actual.has(root)) actual.set(root, []);
        actual.get(root).push(...page.posts.map((post) => post.permalink));
      }
      for (const [root, urls] of expected) {
        assert.ok(actual.has(root), `Missing archive: ${root}`);
        assert.deepEqual([...actual.get(root)].sort(), [...urls].sort(), `Wrong membership: ${root}`);
      }
      for (const [root, urls] of actual) {
        assert.deepEqual([...urls].sort(), [...(expected.get(root) ?? [])].sort(), `Unexpected membership: ${root}`);
      }
    }
  }
});

test("date and author archives contain every applicable story exactly once", () => {
  for (const lang of ["en", "sl"]) {
    const groups = new Map();
    for (const page of wordpressArchives.filter((page) => page.lang === lang && ["year", "month", "author"].includes(page.kind))) {
      if (!groups.has(page.key)) groups.set(page.key, []);
      groups.get(page.key).push(...page.posts);
    }
    for (const [key, actual] of groups) {
      const [kind, date] = key.split(":");
      const expected = kind === "author"
        ? blogPosts[lang]
        : blogPosts[lang].filter((post) => String(post.date).startsWith(date));
      assert.deepEqual(actual.map((post) => post.permalink).sort(), expected.map((post) => post.permalink).sort(), `Wrong membership: ${lang} ${key}`);
    }
    for (const post of blogPosts[lang]) {
      for (const key of [`year:${post.date.slice(0, 4)}`, `month:${post.date.slice(0, 7)}`, "author:zan"]) {
        assert.ok(groups.get(key)?.some((member) => member.permalink === post.permalink), `Missing ${post.permalink} in ${key}`);
      }
    }
  }
});

test("merges authored posts into the WordPress archive families", () => {
  const author = wordpressArchives.find((page) => page.lang === "sl" && page.canonicalPath === "/author/zan/");
  const year = wordpressArchives.find((page) => page.lang === "sl" && page.canonicalPath === "/2026/");
  const month = wordpressArchives.find((page) => page.lang === "sl" && page.canonicalPath === "/2026/08/");
  const category = wordpressArchives.find((page) => page.lang === "sl" && page.canonicalPath === "/category/soncev-mrk/");
  const categoryEnglish = wordpressArchives.find((page) => page.lang === "en" && page.canonicalPath === "/en/category/solar-eclipse/");

  assert.equal(author.totalPosts, blogPosts.sl.length);
  assert.deepEqual(author.posts.slice(0, 4).map((post) => post.id), [
    "martin-strel-planinsko-polje",
    "microplastics-postojna-cave",
    "no-time-to-pose-planinska-jama",
    "crescent-sun-vremscica"
  ]);
  assert.deepEqual(year.posts.map((post) => post.id), [
    "martin-strel-planinsko-polje",
    "microplastics-postojna-cave",
    "no-time-to-pose-planinska-jama",
    "crescent-sun-vremscica"
  ]);
  assert.deepEqual(month.posts.map((post) => post.id), year.posts.slice(2).map((post) => post.id));
  assert.deepEqual(category.posts.map((post) => post.id), ["crescent-sun-vremscica"]);
  assert.deepEqual(categoryEnglish.posts.map((post) => post.id), ["crescent-sun-vremscica"]);
  assert.equal(category.alternateUrl, "/en/category/solar-eclipse/");
  assert.equal(categoryEnglish.alternateUrl, "/category/soncev-mrk/");
});

test("keeps authored taxonomy memberships aligned with the existing WordPress vocabulary", () => {
  const planinska = blogPosts.en.find((post) => post.id === "no-time-to-pose-planinska-jama");
  const eclipse = blogPosts.en.find((post) => post.id === "crescent-sun-vremscica");

  assert.deepEqual(planinska.categories.map((term) => term.slug), ["cave-diving", "jame", "voda"]);
  assert.deepEqual(planinska.tags.map((term) => term.slug), [
    "jama", "jame", "jamski-potapljac", "planina", "podzemlje", "potapljanje", "voda", "coln", "colnarjenje"
  ]);
  assert.deepEqual(eclipse.categories.map((term) => term.slug), ["solar-eclipse", "sonce", "luna", "nebo", "oblaki", "vreme"]);
  assert.deepEqual(eclipse.tags.map((term) => term.slug), ["astrofoto", "astronomija", "luna", "oblak", "oblaki", "sonce", "vreme"]);

  for (const slug of ["jame", "voda"]) {
    assert.ok(wordpressArchives.find((page) => page.lang === "sl" && page.canonicalPath === `/category/${slug}/`).posts.some((post) => post.id === planinska.id));
  }
  for (const slug of ["jama", "jame", "jamski-potapljac", "planina", "podzemlje", "potapljanje", "voda", "coln", "colnarjenje"]) {
    assert.ok(wordpressArchives.find((page) => page.lang === "sl" && page.canonicalPath === `/tag/${slug}/`).posts.some((post) => post.id === planinska.id));
  }
});

test("has one complete GPT translation record for every migrated post", () => {
  assert.equal(Object.keys(translations).length, posts.length);

  posts.forEach((post) => {
    const entry = translations[post.id];
    const segments = getTranslatableSegments(post.content);
    assert.equal(entry.id, post.id);
    assert.ok(["en", "sl"].includes(entry.sourceLanguage));
    assert.ok(["en", "sl"].includes(entry.targetLanguage));
    assert.notEqual(entry.sourceLanguage, entry.targetLanguage);
    assert.ok(entry.title.trim());
    assert.ok(entry.summary.trim());
    assert.equal(entry.content.length, segments.length);
    entry.content.forEach((segment, index) => {
      assert.equal(segment.source, segments[index].source, `Source drift in post ${post.id}, segment ${index + 1}`);
      assert.ok(segment.translation.trim(), `Blank translation in post ${post.id}, segment ${index + 1}`);
      assert.doesNotMatch(segment.translation, /<[^>]+>/, `HTML found in translation for post ${post.id}`);
    });
  });
});

test("renders Slovenian at every legacy URL and English under /en without altering original content", () => {
  assert.equal(variants.byLanguage.sl.length, posts.length);
  assert.equal(variants.byLanguage.en.length, posts.length);
  assert.equal(variants.all.length, posts.length * 2);

  posts.forEach((post, index) => {
    const entry = translations[post.id];
    const slovenian = variants.byLanguage.sl[index];
    const english = variants.byLanguage.en[index];
    const original = entry.sourceLanguage === "sl" ? slovenian : english;
    const translated = entry.sourceLanguage === "sl" ? english : slovenian;

    assert.equal(slovenian.permalink, post.permalink);
    assert.equal(english.permalink, `/en${post.permalink}`);
    assert.equal(slovenian.alternateUrl, english.permalink);
    assert.equal(english.alternateUrl, slovenian.permalink);
    assert.equal(original.title, post.title);
    assert.equal(original.summary, post.summary);
    assert.equal(original.content, post.content);

    const expectedTranslation = applyTextTranslations(post.content, entry.content, `post ${post.id}`);
    assert.equal(translated.content, expectedTranslation);
    assert.deepEqual(markup(translated.content), markup(post.content), `Markup changed in translated post ${post.id}`);
    assert.deepEqual(mediaSources(translated.content), mediaSources(post.content), `Media changed in translated post ${post.id}`);
  });
});

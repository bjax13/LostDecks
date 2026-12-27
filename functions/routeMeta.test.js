"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  renderRouteMeta,
  renderRouteMetaHtml,
  CACHE_CONTROL_OK,
  CACHE_CONTROL_MISS,
} = require("./routeMeta");
const { resolveRouteSeo, pinOgImageUrl, buildCollectibleDetailMeta } = require("./routeSeo");
const { escapeHtml, injectShareMeta, __test } = require("./shareMeta");
const { getCollectibleRecord } = require("./discord/collectibles");

const SAMPLE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <title>ShardStash</title>
  <meta name="description" content="Track your Lost Tales Story Deck cards and ChasmFriends pins, and find collectors to trade with.">
  <meta property="og:title" content="ShardStash">
  <meta property="og:description" content="Track your Lost Tales Story Deck cards and ChasmFriends pins, and find collectors to trade with.">
  <meta property="og:url" content="https://shardstash.web.app/">
  <meta property="og:image" content="https://shardstash.web.app/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="ShardStash">
  <meta name="twitter:description" content="Track your Lost Tales Story Deck cards and ChasmFriends pins, and find collectors to trade with.">
  <meta name="twitter:image" content="https://shardstash.web.app/og-image.png">
  <link rel="canonical" href="https://shardstash.web.app/">
</head>
<body><div id="root"></div></body>
</html>`;

/** Production Vite shell shape: no pre-injected canonical link (see frontend/index.html). */
const SHELL_WITHOUT_CANONICAL = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>ShardStash</title>
  <meta name="description" content="Track your Lost Tales Story Deck cards and ChasmFriends pins, and find collectors to trade with.">
  <meta property="og:title" content="ShardStash">
  <meta property="og:description" content="Track your Lost Tales Story Deck cards and ChasmFriends pins, and find collectors to trade with.">
  <meta property="og:url" content="https://shardstash.web.app/">
  <meta property="og:image" content="https://shardstash.web.app/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="ShardStash">
  <meta name="twitter:description" content="Track your Lost Tales Story Deck cards and ChasmFriends pins, and find collectors to trade with.">
  <meta name="twitter:image" content="https://shardstash.web.app/og-image.png">
</head>
<body><div id="root"></div></body>
</html>`;

test.beforeEach(() => {
  __test.setBaseHtmlForTests(SAMPLE_HTML);
});

test.after(() => {
  __test.resetBaseHtmlCache();
});

test("resolveRouteSeo homepage matches client STATIC_PAGE_META", () => {
  const meta = resolveRouteSeo("/");
  assert.equal(meta.title, "ShardStash");
  assert.equal(meta.url, "https://shardstash.web.app/");
  assert.equal(meta.notFound, false);
});

test("resolveRouteSeo getting-started and about", () => {
  const gs = resolveRouteSeo("/getting-started");
  assert.match(gs.title, /Getting started · ShardStash/);
  assert.equal(gs.url, "https://shardstash.web.app/getting-started");

  const about = resolveRouteSeo("/about");
  assert.match(about.title, /About · ShardStash/);
  assert.equal(about.url, "https://shardstash.web.app/about");
});

test("resolveRouteSeo collectibles index", () => {
  const meta = resolveRouteSeo("/collectibles");
  assert.match(meta.title, /Collectibles · ShardStash/);
  assert.equal(meta.url, "https://shardstash.web.app/collectibles");
});

test("resolveRouteSeo pin with photo uses pin OG image", () => {
  const pin = getCollectibleRecord("PIN-CPS1-01");
  assert.ok(pin?.image >= 1);
  const meta = resolveRouteSeo("/collectibles/PIN-CPS1-01");
  assert.match(meta.title, /PIN-CPS1-01|· ShardStash/);
  assert.equal(
    meta.image,
    `https://shardstash.web.app/pin-images/PIN-CPS1-01-800.webp?v=${pin.image}`,
  );
  assert.equal(meta.notFound, false);
});

test("resolveRouteSeo pin without photo uses default OG image", () => {
  const meta = resolveRouteSeo("/collectibles/PIN-CF-01");
  assert.equal(meta.image, "https://shardstash.web.app/og-image.png");
  assert.equal(meta.notFound, false);
});

test("resolveRouteSeo card SKU includes finish in title", () => {
  const meta = resolveRouteSeo("/collectibles/LT24-ELS-01/LT24-ELS-01-DUN");
  assert.match(meta.title, /Dun/i);
  assert.match(meta.description, /Browse Dun/i);
  assert.equal(meta.url, "https://shardstash.web.app/collectibles/LT24-ELS-01/LT24-ELS-01-DUN");
  assert.equal(meta.image, "https://shardstash.web.app/og-image.png");
});

test("resolveRouteSeo retired pin still resolves", () => {
  const meta = resolveRouteSeo("/collectibles/PIN-CPS4-03");
  assert.match(meta.title, /Series 4 - Pin 3/);
  assert.equal(meta.notFound, false);
});

test("resolveRouteSeo unknown collectible is notFound with noindex meta path", () => {
  const meta = resolveRouteSeo("/collectibles/UNKNOWN-SKU-999");
  assert.equal(meta.notFound, true);
  assert.match(meta.title, /not found/i);
});

test("injectShareMeta escapes XSS in collectible titles", () => {
  const evilTitle = `"><script>alert(1)</script>`;
  const html = injectShareMeta(SAMPLE_HTML, {
    title: evilTitle,
    description: evilTitle,
    url: `https://shardstash.web.app/collectibles/${encodeURIComponent("x")}`,
    image: "https://shardstash.web.app/og-image.png",
  });
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(html, /&quot;&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("renderRouteMetaHtml unknown collectible injects robots noindex", async () => {
  const { html, notFound } = await renderRouteMetaHtml("/collectibles/UNKNOWN-ID-99");
  assert.equal(notFound, true);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /Collectible not found/);
});

test("renderRouteMetaHtml pin with photo injects og:image", async () => {
  const pin = getCollectibleRecord("PIN-CPS1-01");
  const { html } = await renderRouteMetaHtml("/collectibles/PIN-CPS1-01");
  const expected = escapeHtml(
    `https://shardstash.web.app/pin-images/PIN-CPS1-01-800.webp?v=${pin.image}`,
  );
  assert.match(
    html,
    new RegExp(`property="og:image" content="${expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`),
  );
  assert.match(html, /<meta property="og:image:width" content="800">/);
  assert.match(html, /<meta property="og:image:height" content="800">/);
  assert.doesNotMatch(html, /<meta property="og:image:width" content="1200">/);
});

function assertShellWithoutCanonicalMetaIntegrity(html, canonicalHref) {
  const escapedHref = escapeHtml(canonicalHref);
  assert.match(
    html,
    new RegExp(`<link rel="canonical" href="${escapedHref.replaceAll("$", "\\$")}">`),
  );
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(
    html,
    new RegExp(`href="${escapedHref.replaceAll("$", "\\$")}"><meta name="robots"`),
  );
  assert.equal((html.match(/<\/head>/g) ?? []).length, 1);
}

test("renderRouteMetaHtml dollar-sign paths do not corrupt head without canonical shell", async () => {
  __test.setBaseHtmlForTests(SHELL_WITHOUT_CANONICAL);
  const cases = [
    {
      pathname: "/collectibles/$&",
      href: "https://shardstash.web.app/collectibles/$&",
    },
    {
      pathname: "/collectibles/$$",
      href: "https://shardstash.web.app/collectibles/$$",
    },
  ];
  for (const { pathname, href } of cases) {
    const { html, notFound } = await renderRouteMetaHtml(pathname);
    assert.equal(notFound, true, pathname);
    assertShellWithoutCanonicalMetaIntegrity(html, href);
  }
});

test("pinOgImageUrl returns null for invalid version", () => {
  assert.equal(pinOgImageUrl({ collectibleType: "pin", id: "PIN-CF-01", image: 0 }), null);
  assert.equal(pinOgImageUrl({ collectibleType: "card", id: "LT24-ELS-01" }), null);
});

test("renderRouteMeta handler sets cache headers and status", async () => {
  const calls = [];
  const res = {
    setHeader(key, value) {
      calls.push([key, value]);
    },
    status(code) {
      return {
        send(body) {
          calls.push(["status", code, body]);
        },
      };
    },
    redirect(code, dest) {
      calls.push(["redirect", code, dest]);
    },
  };

  await renderRouteMeta({ path: "/getting-started", url: "/getting-started" }, res);
  assert.ok(calls.some((c) => c[0] === "Cache-Control" && c[1] === CACHE_CONTROL_OK));
  assert.ok(calls.some((c) => c[0] === "status" && c[1] === 200));

  calls.length = 0;
  await renderRouteMeta(
    { path: "/collectibles/UNKNOWN-XYZ", url: "/collectibles/UNKNOWN-XYZ" },
    res,
  );
  assert.ok(calls.some((c) => c[0] === "Cache-Control" && c[1] === CACHE_CONTROL_MISS));
  assert.ok(calls.some((c) => c[0] === "status" && c[1] === 404));
});

test("buildCollectibleDetailMeta aligns canonical path without doubled sku", () => {
  const meta = buildCollectibleDetailMeta("PIN-CF-01", "PIN-CF-01");
  assert.equal(meta.url, "https://shardstash.web.app/collectibles/PIN-CF-01");
});

test("resolveRouteSeo excess collectibles depth is notFound", () => {
  const meta = resolveRouteSeo("/collectibles/a/b/c");
  assert.equal(meta.notFound, true);
  assert.equal(meta.url, "https://shardstash.web.app/collectibles/a/b/c");
});

test("renderRouteMeta returns 404 for excess collectibles depth (no redirect)", async () => {
  const calls = [];
  const res = {
    setHeader(key, value) {
      calls.push([key, value]);
    },
    status(code) {
      return {
        send(body) {
          calls.push(["status", code, body]);
        },
      };
    },
    redirect(code, dest) {
      calls.push(["redirect", code, dest]);
    },
  };

  await renderRouteMeta({ path: "/collectibles/a/b/c", url: "/collectibles/a/b/c" }, res);
  assert.ok(calls.some((c) => c[0] === "status" && c[1] === 404));
  assert.ok(!calls.some((c) => c[0] === "redirect"));
  const body = calls.find((c) => c[0] === "status" && c[1] === 404)?.[2] ?? "";
  assert.match(body, /<meta name="robots" content="noindex">/);
});

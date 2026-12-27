"use strict";

const { onRequest } = require("firebase-functions/v2/https");
const { injectShareMeta, loadBaseHtmlAsync } = require("./shareMeta");
const { isRouteMetaPath, parseRouteMetaPath, resolveRouteSeo } = require("./routeSeo");

const CACHE_CONTROL_OK = "public, max-age=60, s-maxage=300";
const CACHE_CONTROL_MISS = "public, max-age=300, s-maxage=300";

async function renderRouteMetaHtml(pathname) {
  const baseHtml = await loadBaseHtmlAsync();
  const meta = resolveRouteSeo(pathname);
  const injected = injectShareMeta(baseHtml, {
    title: meta.title,
    description: meta.description,
    url: meta.url,
    image: meta.image,
    imageWidth: meta.imageWidth,
    imageHeight: meta.imageHeight,
    robots: meta.notFound ? "noindex" : undefined,
  });
  return { html: injected, notFound: meta.notFound };
}

const renderRouteMeta = onRequest(
  {
    maxInstances: 10,
    timeoutSeconds: 15,
  },
  async (req, res) => {
    try {
      const rawPath = req.path || req.url || "/";
      const { pathname, invalid } = parseRouteMetaPath(rawPath);
      if (invalid) {
        const { html } = await renderRouteMetaHtml("/404");
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", CACHE_CONTROL_MISS);
        res.status(404).send(html);
        return;
      }

      const { handled } = isRouteMetaPath(pathname);
      if (!handled) {
        res.redirect(302, "/index.html");
        return;
      }

      const { html, notFound } = await renderRouteMetaHtml(pathname);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", notFound ? CACHE_CONTROL_MISS : CACHE_CONTROL_OK);
      res.status(notFound ? 404 : 200).send(html);
    } catch (err) {
      console.error("renderRouteMeta failed", err);
      try {
        const baseHtml = await loadBaseHtmlAsync();
        const fallback = injectShareMeta(baseHtml, {
          title: "ShardStash",
          description:
            "Track your Lost Tales Story Deck cards and ChasmFriends pins, and find collectors to trade with.",
          url: "https://shardstash.web.app/",
        });
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.status(500).send(fallback);
      } catch (innerErr) {
        console.error("renderRouteMeta fallback failed", innerErr);
        res.status(500).send("Internal error");
      }
    }
  },
);

module.exports = {
  renderRouteMeta,
  renderRouteMetaHtml,
  CACHE_CONTROL_OK,
  CACHE_CONTROL_MISS,
};

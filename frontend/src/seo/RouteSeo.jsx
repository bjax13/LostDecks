import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { applyDocumentMeta } from "./applyDocumentMeta.js";
import { resolveRouteSeo } from "./resolveRouteSeo.js";

export default function RouteSeo() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    // `/t/*` is rendered by renderShareMeta with collector-specific title/description.
    if (pathname.startsWith("/t/")) {
      return;
    }
    const meta = resolveRouteSeo(pathname);
    applyDocumentMeta({
      title: meta.title,
      description: meta.description,
      url: meta.url,
    });
  }, [pathname]);

  return null;
}

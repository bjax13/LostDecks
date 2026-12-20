import { useGlobalSearchParams, usePathname } from "expo-router";
import { useEffect } from "react";
import { capturePostHogScreen } from "./posthog";

/** Sends `$pageview` on initial load and on Expo Router pathname changes. */
export function PostHogScreenviews() {
  const pathname = usePathname();
  const searchParams = useGlobalSearchParams();

  useEffect(() => {
    const query = Object.entries(searchParams)
      .flatMap(([k, v]) => {
        if (v == null) {
          return [];
        }
        const values = Array.isArray(v) ? v : [v];
        return values.filter((item) => item != null).map((item) => `${k}=${item}`);
      })
      .join("&");
    const path = query ? `${pathname}?${query}` : pathname;
    capturePostHogScreen(path);
  }, [pathname, searchParams]);

  return null;
}

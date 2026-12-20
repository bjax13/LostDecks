import type { ConfigContext, ExpoConfig } from "expo/config";

/** Static Expo config lives in `app.json`; use this file for dynamic overrides later. */
export default ({ config }: ConfigContext): ExpoConfig => config as ExpoConfig;

import type { ExpoConfig } from "expo/config";

const bundleId = "app.shardstash.mobile";

const config: ExpoConfig = {
  name: "ShardStash",
  slug: "shardstash",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "shardstash",
  userInterfaceStyle: "dark",
  ios: {
    supportsTablet: true,
    bundleIdentifier: bundleId,
    infoPlist: {
      UIBackgroundModes: [],
    },
  },
  android: {
    package: bundleId.replace(/\./g, "_"),
    adaptiveIcon: {
      backgroundColor: "#1a0f2e",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: "metro",
    output: "single",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        image: "./assets/images/splash-icon.png",
        resizeMode: "contain",
        backgroundColor: "#0d0a1a",
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    eas: {
      projectId: "shardstash-mobile-placeholder",
    },
    siteUrl: "https://shardstash.web.app",
  },
};

export default config;

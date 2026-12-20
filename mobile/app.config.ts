import type { ExpoConfig } from "expo/config";

const bundleId = "app.shardstash.mobile";

const photoImportPurpose =
  "ShardStash uses photos of your cards and pins to suggest items for AI-assisted stash import.";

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
    buildNumber: "1",
    infoPlist: {
      UIBackgroundModes: [],
      ITSAppUsesNonExemptEncryption: false,
      NSCameraUsageDescription: `${photoImportPurpose} The camera captures new pictures for import.`,
      NSPhotoLibraryUsageDescription: `${photoImportPurpose} The photo library lets you choose existing pictures for import.`,
    },
  },
  android: {
    versionCode: 1,
    package: bundleId.replace(/\./g, "_"),
    permissions: ["android.permission.CAMERA"],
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
    [
      "expo-image-picker",
      {
        photosPermission: photoImportPurpose,
        cameraPermission: `${photoImportPurpose} The camera captures new pictures for import.`,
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

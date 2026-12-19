import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Native iOS/Android shells for the App Store and Google Play.
 * Build the web app first (npm run build), then `npx cap sync`.
 */
const config: CapacitorConfig = {
  appId: "com.aetherlab.kquest",
  appName: "K-Quest",
  webDir: "dist",
  ios: {
    contentInset: "never",
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;

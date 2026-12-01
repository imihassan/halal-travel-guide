import type { ConfigContext, ExpoConfig } from 'expo/config';

// The website is served from /halal-travel-guide on GitHub Pages and from the
// root on Cloudflare Pages. EXPO_BASE_URL picks which one a build is for.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  experiments: {
    ...config.experiments,
    baseUrl: process.env.EXPO_BASE_URL ?? config.experiments?.baseUrl,
  },
});

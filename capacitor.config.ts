import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'studio.atelier67.app',
  appName: 'Atelier 67',
  webDir: 'dist',
  backgroundColor: '#F0EBE1',
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
  ios: {
    contentInset: 'never',
    allowsLinkPreview: false,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    // Capacitor 8 SystemBars: keep native inset padding for older WebViews (<140)
    // instead of injecting CSS variables (which races the initial document load),
    // and opt into edge-to-edge env() values when WebView >=140 is available.
    SystemBars: {
      insetsHandling: 'native',
      style: 'LIGHT',
      initialViewportFitValueHint: 'cover',
    },
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      backgroundColor: '#171512',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'LIGHT',
      backgroundColor: '#F0EBE1',
    },
    Media: {
      androidGalleryMode: false,
    },
  },
};

export default config;

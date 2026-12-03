import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.antonovnetp.wingram',
  appName: 'WinGram',
  webDir: 'www',
  server: {
    url: 'https://antonovnetp-droid.github.io/WinGram/',
    cleartext: false,
    androidScheme: 'https'
  }
};

export default config;

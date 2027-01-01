import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ds408.lab',
  appName: 'DS-Lab 408',
  webDir: 'dist',
  android: {
    backgroundColor: '#0B0E14',
    allowMixedContent: false,
  },
};

export default config;

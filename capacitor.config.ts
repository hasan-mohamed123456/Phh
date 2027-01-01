import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.physicslab.app',
  appName: 'Physics Lab 3',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;

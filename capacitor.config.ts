/**
 * Capacitor configuration for building PHYSICS LAB 3 as an Android APK.
 * To build: npm run build && npx cap add android && npx cap sync && npx cap open android
 */
const config = {
  appId: 'iq.edu.physicslab3',
  appName: 'PHYSICS LAB 3',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#071120',
    allowMixedContent: false,
  },
};

export default config;

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Disable package exports resolution to avoid @supabase packages loading
// their ESM (.mjs) builds. The ESM builds contain class-extends-Error patterns
// that can cause "TypeError: Cannot call a class as a function" on Android
// when mixed with Babel's CommonJS transform in certain module orderings.
config.resolver.unstable_enablePackageExports = false;

module.exports = config;

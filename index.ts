// Patch console before any imports so expo-notifications Expo Go warnings are suppressed
const _origError = console.error.bind(console);
const _origWarn  = console.warn.bind(console);
console.error = (...args: any[]) => {
  if (typeof args[0] === 'string' && args[0].includes('expo-notifications')) return;
  _origError(...args);
};
console.warn = (...args: any[]) => {
  if (typeof args[0] === 'string' && args[0].includes('expo-notifications')) return;
  _origWarn(...args);
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { registerRootComponent } = require('expo');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { default: App } = require('./App');

registerRootComponent(App);

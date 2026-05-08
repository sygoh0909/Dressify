// src/services/storage.ts
// Simple AsyncStorage helpers for persisting first-time flags
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  BODY_PHOTO_URI: 'dressify_body_photo_uri',
  HAS_ONBOARDED:  'dressify_has_onboarded',
};

// ── Style Preferences (per-user) ──────────────────────────────
// Key is scoped to userId so each account tracks its own flag.
const stylePrefsKey = (userId: string) => `dressify_has_seen_style_prefs_${userId}`;

export async function hasSeenStylePrefs(userId: string): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(stylePrefsKey(userId));
    return val === 'true';
  } catch { return false; }
}

export async function markStylePrefsSeen(userId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(stylePrefsKey(userId), 'true');
  } catch {}
}

export async function clearStylePrefsSeen(userId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(stylePrefsKey(userId));
  } catch {}
}

// ── Body Photo (Mix & Match) ───────────────────────────────────
// Persists the user's body photo URI across sessions
export async function getBodyPhoto(): Promise<string | null> {
  try {
    const val = await AsyncStorage.getItem(KEYS.BODY_PHOTO_URI);
    return val ?? null;
  } catch { return null; }
}

export async function saveBodyPhoto(uri: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.BODY_PHOTO_URI, uri);
  } catch {}
}

export async function clearBodyPhoto(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.BODY_PHOTO_URI);
  } catch {}
}

// ── General onboarding flag ────────────────────────────────────
// True once user has gone through the full signup flow
export async function hasOnboarded(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(KEYS.HAS_ONBOARDED);
    return val === 'true';
  } catch { return false; }
}

export async function markOnboarded(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.HAS_ONBOARDED, 'true');
  } catch {}
}

// Clear all app data (call on logout if you want a full reset)
export async function clearAllAppData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove(Object.values(KEYS));
  } catch {}
}

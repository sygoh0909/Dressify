// src/services/storage.ts
// Simple AsyncStorage helpers for persisting first-time flags
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  HAS_SEEN_STYLE_PREFS: 'dressify_has_seen_style_prefs',
  BODY_PHOTO_URI:       'dressify_body_photo_uri',
  HAS_ONBOARDED:        'dressify_has_onboarded',
};

// ── Style Preferences ─────────────────────────────────────────
// Returns true if user has already completed style preferences
export async function hasSeenStylePrefs(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(KEYS.HAS_SEEN_STYLE_PREFS);
    return val === 'true';
  } catch { return false; }
}

export async function markStylePrefsSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.HAS_SEEN_STYLE_PREFS, 'true');
  } catch {}
}

// Reset when user logs out (so new users on same device see it)
export async function clearStylePrefsSeen(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.HAS_SEEN_STYLE_PREFS);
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

// src/services/storage.ts
// Simple AsyncStorage helpers for persisting first-time flags
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserPreferences } from './api';

const KEYS = {
  HAS_ONBOARDED:  'dressify_has_onboarded',
};

// ── Style Preferences (per-user) ──────────────────────────────
// Key is scoped to userId so each account tracks its own flag.
const stylePrefsKey = (userId: string) => `dressify_has_seen_style_prefs_${userId}`;

export async function hasSeenStylePrefs(userId: string): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(stylePrefsKey(userId));
    if (val === 'true') return true;
    // No local flag — check server for existing preferences
    const prefs = await getUserPreferences();
    if (prefs.styles?.length > 0 || prefs.colors?.length > 0) {
      await AsyncStorage.setItem(stylePrefsKey(userId), 'true');
      return true;
    }
    return false;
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

// ── Wardrobe cache ────────────────────────────────────────────
const wardrobeCacheKey = (userId: string) => `dressify_wardrobe_cache_${userId}`;

export async function getCachedWardrobe(userId: string): Promise<{ items: any[]; savedOutfits: any[]; favourites: any[] } | null> {
  try {
    const raw = await AsyncStorage.getItem(wardrobeCacheKey(userId));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
}

export async function setCachedWardrobe(userId: string, data: { items: any[]; savedOutfits: any[]; favourites: any[] }): Promise<void> {
  try {
    await AsyncStorage.setItem(wardrobeCacheKey(userId), JSON.stringify(data));
  } catch {}
}

export async function clearCachedWardrobe(userId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(wardrobeCacheKey(userId));
  } catch {}
}

// ── Outfit discard history (per-user) ─────────────────────────
// Stores a map of sorted itemId combos → discard count.
// Used to gently penalize repeatedly rejected outfit combos.
const discardKey = (userId: string) => `dressify_outfit_discards_${userId}`;

export type DiscardMap = Record<string, number>;

export async function getDiscardHistory(userId: string): Promise<DiscardMap> {
  try {
    const raw = await AsyncStorage.getItem(discardKey(userId));
    if (!raw) return {};
    return JSON.parse(raw);
  } catch { return {}; }
}

export async function recordDiscard(userId: string, itemIds: string[]): Promise<void> {
  try {
    const map = await getDiscardHistory(userId);
    const key = [...itemIds].sort().join(',');
    map[key] = (map[key] ?? 0) + 1;
    await AsyncStorage.setItem(discardKey(userId), JSON.stringify(map));
  } catch {}
}

// Clear all app data (call on logout if you want a full reset)
export async function clearAllAppData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove(Object.values(KEYS));
  } catch {}
}

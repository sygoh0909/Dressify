// src/services/api.ts
import { supabase } from './supabase';
import * as FileSystem from 'expo-file-system/legacy';
import ENV from './env';

export const API_BASE_URL = ENV.API_URL;

// ── Auth header helpers ─────────────────────────────────────────
async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user?.id || 'anonymous';
  const token  = data.session?.access_token || '';
  return {
    'Content-Type': 'application/json',
    'x-user-id': userId,
    'ngrok-skip-browser-warning': '1',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ── Base fetch ──────────────────────────────────────────────────
async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(`${API_BASE_URL}/${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  return res.json();
}

// ── Types ────────────────────────────────────────────────────────
export interface ClothingItem {
  id: string; userId?: string; name: string; category: string;
  subCategory?: string; image: string; colors?: string[];
  occasions?: string[]; styles?: string[];
  notes?: string; createdAt?: string;
}

export interface SavedOutfit {
  id: string; userId?: string; name: string;
  itemIds: string[]; occasion?: string;
  compositeImageUrl?: string; createdAt?: string;
}

export interface ProfileStats {
  wardrobeItems: number;
  savedOutfits: number;
  favourites: number;
}


// ── Wardrobe ─────────────────────────────────────────────────────
export const getWardrobeItems = () =>
  apiFetch<{ success: boolean; items: ClothingItem[] }>('wardrobe/items')
    .then(r => r.items);

export const addWardrobeItem = (item: Omit<ClothingItem, 'id' | 'userId' | 'createdAt'>) =>
  apiFetch<{ success: boolean; item: ClothingItem }>('wardrobe/items', {
    method: 'POST', body: JSON.stringify(item),
  }).then(r => r.item);

export const updateWardrobeItem = (item: ClothingItem) =>
  apiFetch<{ success: boolean }>(`wardrobe/items/${item.id}`, {
    method: 'PUT', body: JSON.stringify(item),
  });

export const deleteWardrobeItem = (id: string) =>
  apiFetch<{ success: boolean }>(`wardrobe/items/${id}`, { method: 'DELETE' });

// ── Saved outfits ─────────────────────────────────────────────────
export const getSavedOutfits = () =>
  apiFetch<{ success: boolean; outfits: SavedOutfit[] }>('saved-outfits')
    .then(r => r.outfits);

export const saveOutfit = (data: { name: string; itemIds: string[]; occasion?: string; compositeImageUrl?: string }) =>
  apiFetch<{ success: boolean; outfit: SavedOutfit }>('saved-outfits', {
    method: 'POST', body: JSON.stringify(data),
  }).then(r => r.outfit);

export const deleteSavedOutfit = (id: string) =>
  apiFetch<{ success: boolean }>(`saved-outfits/${id}`, { method: 'DELETE' });

// ── Favourites ────────────────────────────────────────────────────
export const getFavourites = () =>
  apiFetch<{ success: boolean; favourites: SavedOutfit[] }>('saved-outfits/favourites')
    .then(r => r.favourites);

export const addFavourite = (data: { name: string; itemIds: string[]; occasion?: string; compositeImageUrl?: string }) =>
  apiFetch<{ success: boolean; favourite: SavedOutfit }>('saved-outfits/favourites', {
    method: 'POST', body: JSON.stringify(data),
  }).then(r => r.favourite);

export const deleteFavourite = (id: string) =>
  apiFetch<{ success: boolean }>(`saved-outfits/favourites/${id}`, { method: 'DELETE' });

// ── Bootstrap (all user data in one request) ─────────────────────
export interface BootstrapData {
  items: ClothingItem[];
  savedOutfits: SavedOutfit[];
  favourites: SavedOutfit[];
}

export const getUserBootstrap = (): Promise<BootstrapData> =>
  apiFetch<{ success: boolean; items: ClothingItem[]; savedOutfits: SavedOutfit[]; favourites: SavedOutfit[] }>('user/bootstrap')
    .then(({ success, ...data }) => data);

// ── Profile stats ─────────────────────────────────────────────────
export const getProfileStats = () =>
  apiFetch<{ success: boolean } & ProfileStats>('user/profile-stats')
    .then(({ success, ...stats }) => stats as ProfileStats);


// ── Scan / analyze ────────────────────────────────────────────────
export const analyzeClothingImage = (params: { imageUrl?: string; imageBase64?: string }) =>
  apiFetch<{ success: boolean; item: Partial<ClothingItem> }>('scan/analyze', {
    method: 'POST', body: JSON.stringify(params),
  }).then(r => r.item);

export const removeBgFromUrl = (imageUrl: string): Promise<string> =>
  apiFetch<{ success: boolean; imageBase64: string; mimeType: string }>(
    'scan/remove-bg-from-url',
    { method: 'POST', body: JSON.stringify({ imageUrl }) },
  ).then(r => `data:${r.mimeType};base64,${r.imageBase64}`);

// ── Image storage ─────────────────────────────────────────────────
export async function uploadClothingImage(imageUri: string): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id ?? 'anonymous';

  let mime = 'image/jpeg';
  let ext = 'jpg';
  let uploadBody: Uint8Array | Blob;

  if (imageUri.startsWith('data:')) {
    const [header, b64] = imageUri.split(',');
    const mimeMatch = header.match(/data:([^;]+)/);
    if (mimeMatch) {
      mime = mimeMatch[1];
      ext = mime === 'image/png' ? 'png' : 'jpg';
    }
    const byteChars = atob(b64);
    const byteArr = new Uint8Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
    uploadBody = byteArr;
  } else if (imageUri.startsWith('blob:') || imageUri.startsWith('http')) {
    // Web: blob/object URL from ImagePicker — fetch directly, no FileSystem needed
    const resp = await fetch(imageUri);
    const blob = await resp.blob();
    mime = blob.type || 'image/jpeg';
    ext = mime === 'image/png' ? 'png' : 'jpg';
    uploadBody = blob;
  } else {
    // Native: file:// URI — read via expo-file-system
    const b64 = await FileSystem.readAsStringAsync(imageUri, {
      encoding: 'base64' as any,
    });
    const uriExt = imageUri.split('.').pop()?.toLowerCase() ?? 'jpg';
    ext = uriExt === 'png' ? 'png' : uriExt === 'heic' || uriExt === 'heif' ? 'heic' : 'jpg';
    mime = ext === 'png' ? 'image/png' : ext === 'heic' ? 'image/heic' : 'image/jpeg';
    const byteChars = atob(b64);
    const byteArr = new Uint8Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
    uploadBody = byteArr;
  }

  const path = `${userId}/${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from('wardrobe-images')
    .upload(path, uploadBody, { contentType: mime, upsert: false });

  if (error) throw new Error(`Image upload failed: ${error.message}`);

  const { data: urlData } = supabase.storage
    .from('wardrobe-images')
    .getPublicUrl(path);

  return urlData.publicUrl;
}

// ── Upload composite image to Supabase storage ────────────────────
export async function uploadCompositeImage(base64: string, mimeType: string): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id ?? 'anonymous';

  const byteChars = atob(base64);
  const byteArr = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
  const blob = new Blob([byteArr], { type: mimeType });

  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  const path = `${userId}/outfits/${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from('wardrobe-images')
    .upload(path, blob, { contentType: mimeType, upsert: false });

  if (error) throw new Error(`Composite upload failed: ${error.message}`);

  const { data: urlData } = supabase.storage
    .from('wardrobe-images')
    .getPublicUrl(path);

  return urlData.publicUrl;
}

// ── Calendar ──────────────────────────────────────────────────────
export const scheduleOutfit = (event: { date: string; outfitName: string; outfitType: string; itemIds?: string[]; notes?: string }) =>
  apiFetch<{ success: boolean; event: any }>('calendar/schedule', {
    method: 'POST', body: JSON.stringify(event),
  }).then(r => r.event);

export const getCalendarEvents = () =>
  apiFetch<{ success: boolean; events: any[] }>('calendar')
    .then(r => r.events);

export const deleteCalendarEvent = (id: string) =>
  apiFetch<{ success: boolean }>(`calendar/${id}`, { method: 'DELETE' });

// ── Preferences ───────────────────────────────────────────────────
export interface UserPreferences {
  styles: string[];
  colors: string[];
}

export const saveUserPreferences = (prefs: UserPreferences) =>
  apiFetch<{ success: boolean }>('user/preferences', {
    method: 'POST', body: JSON.stringify(prefs),
  });

export const getUserPreferences = (): Promise<UserPreferences> =>
  apiFetch<{ success: boolean; preferences: UserPreferences }>('user/preferences')
    .then(r => r.preferences ?? { styles: [], colors: [] })
    .catch(() => ({ styles: [], colors: [] }));

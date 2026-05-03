// src/services/api.ts
import { supabase } from './supabase';

export const API_BASE_URL = 'http://localhost:8000'; // Python backend

// ── Auth header helper ──────────────────────────────────────
async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user?.id || 'anonymous';
  const token  = data.session?.access_token || '';
  return {
    'Content-Type': 'application/json',
    'x-user-id': userId,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ── Base fetch ──────────────────────────────────────────────
async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(`${API_BASE_URL}/${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  return res.json();
}

// ── Types ────────────────────────────────────────────────────
export interface ClothingItem {
  id: string; userId?: string; name: string; category: string;
  subCategory?: string; image: string; colors?: string[];
  seasons?: string[]; occasions?: string[]; notes?: string;
  createdAt?: string;
}

export interface Outfit {
  id: number; name: string; items: string[];
  description: string; category: string;
}

export interface UserPreferences { styles: string[]; colors: string[]; }

// ── Wardrobe ─────────────────────────────────────────────────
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

// ── Outfit recommendations ────────────────────────────────────
export const getOutfitRecommendations = (
  wardrobeItems: ClothingItem[],
  preferences: UserPreferences,
  occasion = 'casual',
  weather = 'mild',
) =>
  apiFetch<{ success: boolean; outfits: Outfit[] }>('outfits/recommend', {
    method: 'POST',
    body: JSON.stringify({ wardrobeItems, preferences, occasion, weather }),
  }).then(r => r.outfits);

// ── Scan / analyze ────────────────────────────────────────────
export const analyzeClothingImage = (params: { imageUrl?: string; imageBase64?: string }) =>
  apiFetch<{ success: boolean; item: Partial<ClothingItem> }>('scan/analyze', {
    method: 'POST', body: JSON.stringify(params),
  }).then(r => r.item);

export interface ImageQuality {
  ok: boolean;
  issues: string[];
  score: number;
}

export interface AnalyzedClothingItem extends Partial<ClothingItem> {
  pattern?: string;
  material?: string;
  fit?: string;
}

export interface UploadAnalyzeResult {
  success: boolean;
  quality: ImageQuality;
  processedImageBase64: string;
  mimeType: string;
  item: AnalyzedClothingItem;
}

async function authHeadersNoContentType(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user?.id || 'anonymous';
  const token  = data.session?.access_token || '';
  return {
    'x-user-id': userId,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** Check photo quality before uploading */
export async function checkImageQuality(file: File): Promise<ImageQuality> {
  const headers = await authHeadersNoContentType();
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE_URL}/scan/check-quality`, {
    method: 'POST', headers, body: form,
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data as ImageQuality;
}

/** Remove background from a clothing photo */
export async function removeClothingBackground(file: File): Promise<{
  imageBase64: string; mimeType: string; quality: ImageQuality;
}> {
  const headers = await authHeadersNoContentType();
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE_URL}/scan/remove-bg`, {
    method: 'POST', headers, body: form,
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  return res.json();
}

/** Upload a photo, remove background and detect clothing attributes in one call */
export async function uploadAndAnalyzeClothing(file: File): Promise<UploadAnalyzeResult> {
  const headers = await authHeadersNoContentType();
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE_URL}/scan/upload-and-analyze`, {
    method: 'POST', headers, body: form,
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  return res.json();
}

// ── Calendar ──────────────────────────────────────────────────
export const scheduleOutfit = (event: { date: string; outfitName: string; outfitType: string; notes?: string }) =>
  apiFetch<{ success: boolean; event: any }>('calendar/schedule', {
    method: 'POST', body: JSON.stringify(event),
  }).then(r => r.event);

// ── Preferences ───────────────────────────────────────────────
export const saveUserPreferences = (prefs: UserPreferences) =>
  apiFetch<{ success: boolean }>('user/preferences', {
    method: 'POST', body: JSON.stringify(prefs),
  });

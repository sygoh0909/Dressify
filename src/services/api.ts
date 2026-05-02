// src/services/api.ts
// ─────────────────────────────────────────────
// HOW TO CONNECT TO YOUR n8n:
// 1. Go to your n8n dashboard
// 2. Open any webhook node → copy the "Production URL"
//    It looks like: https://yourname.app.n8n.cloud/webhook/xxxx
// 3. The BASE is everything before the endpoint path
//    e.g. https://yourname.app.n8n.cloud/webhook
// 4. Paste it below as N8N_BASE_URL
// ─────────────────────────────────────────────
import { supabase } from './supabase';

export const N8N_BASE_URL = 'http://localhost:5678/webhook/'; // ← replace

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
async function n8nFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(`${N8N_BASE_URL}/${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  if (!res.ok) throw new Error(`n8n error ${res.status}: ${await res.text()}`);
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
  n8nFetch<{ success: boolean; items: ClothingItem[] }>('wardrobe/items')
    .then(r => r.items);

export const addWardrobeItem = (item: Omit<ClothingItem, 'id' | 'userId' | 'createdAt'>) =>
  n8nFetch<{ success: boolean; item: ClothingItem }>('wardrobe/items', {
    method: 'POST', body: JSON.stringify(item),
  }).then(r => r.item);

export const updateWardrobeItem = (item: ClothingItem) =>
  n8nFetch<{ success: boolean }>(`wardrobe/items/${item.id}`, {
    method: 'PUT', body: JSON.stringify(item),
  });

export const deleteWardrobeItem = (id: string) =>
  n8nFetch<{ success: boolean }>(`wardrobe/items/${id}`, { method: 'DELETE' });

// ── Outfit recommendations ────────────────────────────────────
export const getOutfitRecommendations = (
  wardrobeItems: ClothingItem[],
  preferences: UserPreferences,
  occasion = 'casual',
  weather = 'mild',
) =>
  n8nFetch<{ success: boolean; outfits: Outfit[] }>('outfits/recommend', {
    method: 'POST',
    body: JSON.stringify({ wardrobeItems, preferences, occasion, weather }),
  }).then(r => r.outfits);

// ── Scan / analyze ────────────────────────────────────────────
export const analyzeClothingImage = (params: { imageUrl?: string; imageBase64?: string }) =>
  n8nFetch<{ success: boolean; item: Partial<ClothingItem> }>('scan/analyze', {
    method: 'POST', body: JSON.stringify(params),
  }).then(r => r.item);

// ── Calendar ──────────────────────────────────────────────────
export const scheduleOutfit = (event: { date: string; outfitName: string; outfitType: string; notes?: string }) =>
  n8nFetch<{ success: boolean; event: any }>('calendar/schedule', {
    method: 'POST', body: JSON.stringify(event),
  }).then(r => r.event);

// ── Preferences ───────────────────────────────────────────────
export const saveUserPreferences = (prefs: UserPreferences) =>
  n8nFetch<{ success: boolean }>('user/preferences', {
    method: 'POST', body: JSON.stringify(prefs),
  });

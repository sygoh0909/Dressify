// ============================================================
// api.ts  —  Fashion App → n8n Backend connector
// Place this file at: src/services/api.ts
// ============================================================

// -------------------------------------------------------
// CONFIGURATION — update N8N_BASE_URL after you deploy n8n
// -------------------------------------------------------
const N8N_BASE_URL = 'https://YOUR_N8N_INSTANCE.app.n8n.cloud/webhook';
//  Examples:
//    Self-hosted:  'https://n8n.yourdomain.com/webhook'
//    n8n Cloud:    'https://yourname.app.n8n.cloud/webhook'

// A simple user ID — replace with your real auth system (Supabase Auth, Clerk, etc.)
let currentUserId = 'user-001';
export const setUserId = (id: string) => { currentUserId = id; };

// -------------------------------------------------------
// BASE FETCH HELPER
// -------------------------------------------------------
async function n8nFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${N8N_BASE_URL}/${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': currentUserId,
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`n8n API error ${response.status}: ${error}`);
  }

  return response.json() as Promise<T>;
}

// -------------------------------------------------------
// TYPES
// -------------------------------------------------------
export interface ClothingItem {
  id: string;
  userId?: string;
  name: string;
  category: string;
  subCategory?: string;
  image: string;
  colors?: string[];
  seasons?: string[];
  occasions?: string[];
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Outfit {
  id: number;
  name: string;
  items: string[];
  description: string;
  category: string;
}

export interface OutfitScheduleEvent {
  id?: string;
  date: string;
  outfitName: string;
  outfitType: 'saved' | 'favorite';
  notes?: string;
}

export interface UserPreferences {
  styles: string[];
  colors: string[];
}

export interface AnalyzedItem {
  name: string;
  category: string;
  subCategory: string;
  colors: string[];
  seasons: string[];
  occasions: string[];
  description: string;
}

// -------------------------------------------------------
// WARDROBE API
// -------------------------------------------------------

/** Fetch all wardrobe items for the current user */
export async function getWardrobeItems(): Promise<ClothingItem[]> {
  const res = await n8nFetch<{ success: boolean; items: ClothingItem[] }>(
    'wardrobe/items'
  );
  return res.items;
}

/** Add a new clothing item to the wardrobe */
export async function addWardrobeItem(
  item: Omit<ClothingItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<ClothingItem> {
  const res = await n8nFetch<{ success: boolean; item: ClothingItem }>(
    'wardrobe/items',
    {
      method: 'POST',
      body: JSON.stringify(item),
    }
  );
  return res.item;
}

/** Update an existing clothing item */
export async function updateWardrobeItem(
  item: ClothingItem
): Promise<void> {
  await n8nFetch<{ success: boolean }>(
    `wardrobe/items/${item.id}`,
    {
      method: 'PUT',
      body: JSON.stringify(item),
    }
  );
}

/** Delete a clothing item by ID */
export async function deleteWardrobeItem(id: string): Promise<void> {
  await n8nFetch<{ success: boolean }>(
    `wardrobe/items/${id}`,
    { method: 'DELETE' }
  );
}

// -------------------------------------------------------
// OUTFIT RECOMMENDATIONS API
// -------------------------------------------------------

/** Get AI outfit recommendations based on user's wardrobe + preferences */
export async function getOutfitRecommendations(
  wardrobeItems: ClothingItem[],
  preferences: UserPreferences,
  occasion: string = 'casual',
  weather: string = 'mild'
): Promise<Outfit[]> {
  const res = await n8nFetch<{ success: boolean; outfits: Outfit[] }>(
    'outfits/recommend',
    {
      method: 'POST',
      body: JSON.stringify({ wardrobeItems, preferences, occasion, weather }),
    }
  );
  return res.outfits;
}

// -------------------------------------------------------
// SCAN / ANALYZE API
// -------------------------------------------------------

/** Analyze a clothing item from a photo URL or base64 image */
export async function analyzeClothingImage(params: {
  imageUrl?: string;
  imageBase64?: string;
}): Promise<AnalyzedItem> {
  const res = await n8nFetch<{ success: boolean; item: AnalyzedItem }>(
    'scan/analyze',
    {
      method: 'POST',
      body: JSON.stringify(params),
    }
  );
  return res.item;
}

// -------------------------------------------------------
// CALENDAR / SCHEDULING API
// -------------------------------------------------------

/** Schedule an outfit for a specific date */
export async function scheduleOutfit(
  event: Omit<OutfitScheduleEvent, 'id'>
): Promise<OutfitScheduleEvent> {
  const res = await n8nFetch<{ success: boolean; event: OutfitScheduleEvent }>(
    'calendar/schedule',
    {
      method: 'POST',
      body: JSON.stringify(event),
    }
  );
  return res.event;
}

// -------------------------------------------------------
// USER PREFERENCES API
// -------------------------------------------------------

/** Save user style and color preferences (from onboarding / profile) */
export async function saveUserPreferences(
  preferences: UserPreferences
): Promise<void> {
  await n8nFetch<{ success: boolean }>(
    'user/preferences',
    {
      method: 'POST',
      body: JSON.stringify(preferences),
    }
  );
}

// -------------------------------------------------------
// USAGE EXAMPLES (for copy-paste into your components)
// -------------------------------------------------------
/*

// In WardrobePage.tsx:
import { getWardrobeItems, addWardrobeItem, deleteWardrobeItem } from '../services/api';

// Load items on mount:
useEffect(() => {
  getWardrobeItems().then(setClothingItems).catch(console.error);
}, []);

// Add item:
const handleAdd = async (item) => {
  const saved = await addWardrobeItem(item);
  setClothingItems(prev => [saved, ...prev]);
};

// In OutfitRecommendationsSwipe.tsx:
import { getOutfitRecommendations } from '../services/api';

const [outfits, setOutfits] = useState([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  getOutfitRecommendations(wardrobeItems, userPrefs, 'casual', 'mild')
    .then(setOutfits)
    .finally(() => setLoading(false));
}, []);

// In ScanPage.tsx:
import { analyzeClothingImage, addWardrobeItem } from '../services/api';

const handleScan = async (imageUri: string) => {
  const analyzed = await analyzeClothingImage({ imageUrl: imageUri });
  // analyzed has: name, category, colors, seasons, occasions
  await addWardrobeItem({ ...analyzed, image: imageUri });
};

// In StylePreferencesScreen.tsx:
import { saveUserPreferences } from '../services/api';

const handleComplete = async () => {
  await saveUserPreferences({ styles: selectedStyles, colors: selectedColors });
  onComplete();
};

*/

// src/components/OutfitRecommendationsSwipe.tsx
import { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, PanResponder, Dimensions, Modal,
  Pressable, ScrollView, Platform, StatusBar,
} from 'react-native';
import { crossAlert } from '../services/alert';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, X as XIcon, Sparkles, Sliders, Calendar, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import { addFavourite, getFavourites, getCalendarEvents, getUserPreferences } from '../services/api';
import type { UserPreferences } from '../services/api';
import { OUTFIT_OCCASIONS, COLORS } from '../constants/wardrobe';
import { getDiscardHistory, recordDiscard, type DiscardMap } from '../services/storage';
import { useAuth } from '../context/AuthContext';
import type { ClothingItem } from '../../App';

const { width, height: screenHeight } = Dimensions.get('window');
const SWIPE_THRESHOLD = width * 0.3;
const CARD_H = Math.min(420, screenHeight * 0.46);
const MAX_OUTFITS = 5;

// ── Types ──────────────────────────────────────────────────────
interface RecommendedOutfit {
  id: string;
  name: string;
  occasion: string;
  itemIds: string[];
  pieces: { id: string; name: string; image: string; colors: string[] }[];
}

interface OutfitRecommendationsSwipeProps {
  onNavigate: (page: string, data?: any) => void;
  clothingItems: ClothingItem[];
  persistedQueue: RecommendedOutfit[];
  persistedIdx: number;
  persistedLiked: RecommendedOutfit[];
  persistedPhase: 'filter' | 'swiping' | 'finished';
  onStateChange: (
    queue: RecommendedOutfit[],
    idx: number,
    liked: RecommendedOutfit[],
    phase: 'filter' | 'swiping' | 'finished',
  ) => void;
  onFavAdded?: (fav: { id: string; name: string; itemIds: string[]; occasion?: string }) => void;
}

// ── Slot mapping ───────────────────────────────────────────────
type SlotKey = 'top' | 'bottom' | 'full' | 'outerwear' | 'other';
const CAT_SLOT: Record<string, SlotKey> = {
  Tops: 'top', Bottoms: 'bottom', Dresses: 'full', Jumpsuits: 'full',
  Outerwear: 'outerwear',
};

// ── Client-side outfit builder ─────────────────────────────────
const OCCASION_MAP: Record<string, string[]> = {
  'Casual':   ['Casual'],
  'Work':     ['Work'],
  'Formal':   ['Formal'],
  'Party':    ['Party'],
  'Sports':   ['Sports'],
  'Travel':   ['Travel'],
  'Festive':  ['Festive'],
};

const COLOR_SIMILAR: Record<string, string[]> = {
  'Pink':     ['Red', 'Lavender', 'White'],
  'Red':      ['Pink', 'Orange', 'Brown'],
  'Orange':   ['Red', 'Yellow', 'Brown'],
  'Yellow':   ['Orange', 'Beige', 'White'],
  'Green':    ['Blue', 'Beige', 'White'],
  'Blue':     ['Navy', 'Green', 'Gray'],
  'Navy':     ['Blue', 'Gray', 'Black'],
  'Purple':   ['Lavender', 'Pink', 'Navy'],
  'Lavender': ['Purple', 'Pink', 'White'],
  'Beige':    ['White', 'Brown', 'Yellow'],
  'Brown':    ['Beige', 'Orange', 'Black'],
  'Gray':     ['Black', 'White', 'Navy'],
  'Black':    ['Gray', 'Navy', 'White'],
  'White':    ['Beige', 'Gray', 'Lavender'],
};

// Color harmony groups for pairing
const NEUTRALS = new Set(['Black', 'White', 'Gray', 'Beige', 'Navy', 'Brown']);
const COLOR_HARMONY: Record<string, string[]> = {
  'Pink':     ['White', 'Black', 'Gray', 'Navy', 'Beige', 'Lavender', 'Blue'],
  'Red':      ['Black', 'White', 'Navy', 'Gray', 'Beige'],
  'Orange':   ['White', 'Beige', 'Navy', 'Brown', 'Blue'],
  'Yellow':   ['White', 'Navy', 'Gray', 'Blue', 'Black'],
  'Green':    ['White', 'Beige', 'Black', 'Brown', 'Navy', 'Yellow'],
  'Blue':     ['White', 'Beige', 'Gray', 'Navy', 'Brown', 'Pink'],
  'Navy':     ['White', 'Beige', 'Pink', 'Red', 'Yellow', 'Gray'],
  'Purple':   ['White', 'Black', 'Gray', 'Beige', 'Pink', 'Lavender'],
  'Lavender': ['White', 'Gray', 'Beige', 'Pink', 'Navy', 'Black'],
  'Beige':    ['White', 'Brown', 'Navy', 'Black', 'Pink', 'Blue', 'Green'],
  'Brown':    ['White', 'Beige', 'Black', 'Blue', 'Green', 'Navy'],
  'Gray':     ['White', 'Black', 'Pink', 'Blue', 'Navy', 'Red'],
  'Black':    ['White', 'Beige', 'Pink', 'Red', 'Blue', 'Lavender', 'Gray'],
  'White':    ['Black', 'Navy', 'Blue', 'Pink', 'Beige', 'Brown', 'Gray'],
};

// Subtype formality mapping (0=very casual, 1=casual, 2=smart-casual, 3=formal, 4=dressy)
const SUBTYPE_FORMALITY: Record<string, number> = {
  'T-Shirt': 0, 'Tank Top': 0, 'Hoodie': 0,
  'Sweater': 1, 'Cardigan': 1, 'Shirt': 2, 'Blouse': 3,
  'Jeans': 1, 'Joggers': 0, 'Leggings': 0, 'Shorts': 0,
  'Trousers': 3, 'Skirt': 2,
  'Casual': 1, 'Midi': 2, 'Mini': 1, 'Maxi': 2, 'Cocktail': 4, 'Evening': 4,
  'Sneakers': 0, 'Flats': 2, 'Loafers': 3, 'Heels': 4, 'Boots': 2, 'Sandals': 1,
  'Jacket': 2, 'Blazer': 3, 'Coat': 2, 'Vest': 2, 'Parka': 1, 'Trench': 3,
  'Backpack': 0, 'Tote': 2, 'Handbag': 3, 'Clutch': 4, 'Crossbody': 1, 'Shoulder Bag': 2,
};

// Style preference → matching occasion tags (for boosting items with matching occasions)
const STYLE_OCCASIONS: Record<string, string[]> = {
  'casual':     ['Casual', 'Travel'],
  'formal':     ['Formal', 'Work'],
  'minimalist': ['Work', 'Casual'],
  'streetwear': ['Casual', 'Travel'],
  'romantic':   ['Party', 'Formal'],
  'sporty':     ['Sports', 'Casual'],
};

// Style-to-subtype affinity — which subtypes align with each style preference
const STYLE_SUBTYPES: Record<string, string[]> = {
  'casual':     ['T-Shirt', 'Jeans', 'Sneakers', 'Hoodie', 'Shorts', 'Backpack', 'Crossbody', 'Sandals', 'Tank Top'],
  'formal':     ['Blouse', 'Trousers', 'Blazer', 'Heels', 'Loafers', 'Handbag', 'Shirt', 'Coat', 'Clutch'],
  'minimalist': ['Shirt', 'Trousers', 'Flats', 'Tote', 'Coat', 'Loafers', 'Midi'],
  'streetwear': ['T-Shirt', 'Hoodie', 'Sneakers', 'Joggers', 'Jacket', 'Backpack', 'Shorts'],
  'romantic':   ['Blouse', 'Skirt', 'Midi', 'Heels', 'Flats', 'Mini', 'Maxi', 'Clutch'],
  'sporty':     ['T-Shirt', 'Tank Top', 'Leggings', 'Joggers', 'Sneakers', 'Shorts', 'Hoodie'],
  // Extra preferences (not in main style settings)
  'cozy':       ['Sweater', 'Cardigan', 'Hoodie', 'Joggers', 'Leggings', 'Boots', 'Coat', 'Parka'],
  'elegant':    ['Blouse', 'Midi', 'Maxi', 'Heels', 'Clutch', 'Trench', 'Skirt', 'Coat'],
  'edgy':       ['Jacket', 'Boots', 'T-Shirt', 'Jeans', 'Shorts', 'Backpack', 'Hoodie'],
  'bohemian':   ['Maxi', 'Midi', 'Skirt', 'Sandals', 'Crossbody', 'Blouse', 'Cardigan'],
  'preppy':     ['Shirt', 'Blazer', 'Trousers', 'Skirt', 'Loafers', 'Flats', 'Tote', 'Cardigan'],
  'layered':    ['Cardigan', 'Blazer', 'Jacket', 'Coat', 'Vest', 'Sweater', 'Shirt', 'Trench'],
};

const OTHER_PREFERENCE_OPTIONS = [
  { id: 'cozy', label: 'Cozy' },
  { id: 'elegant', label: 'Elegant' },
  { id: 'edgy', label: 'Edgy' },
  { id: 'bohemian', label: 'Bohemian' },
  { id: 'preppy', label: 'Preppy' },
  { id: 'layered', label: 'Layered' },
];

// Color palette mapping — from preference palette IDs to actual color names (used for user style prefs)
const PALETTE_COLORS: Record<string, string[]> = {
  'neutrals':     ['Black', 'White', 'Gray', 'Beige', 'Brown'],
  'pastels':      ['Pink', 'Lavender', 'Beige', 'White'],
  'jewel-tones':  ['Green', 'Purple', 'Navy', 'Blue', 'Red'],
  'earth-tones':  ['Brown', 'Beige', 'Green', 'Orange'],
  'monochrome':   ['Black', 'White', 'Gray'],
  'bright':       ['Pink', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple'],
};


function itemMatchesOccasion(item: ClothingItem, occasions: string[]): boolean {
  if (!occasions.length) return true;
  if (!item.occasions?.length) return true;
  const allowed = occasions.flatMap(o => OCCASION_MAP[o] ?? [o]);
  return item.occasions.some(oc => allowed.includes(oc));
}


function getFormality(item: ClothingItem): number {
  if (item.subCategory && SUBTYPE_FORMALITY[item.subCategory] !== undefined) {
    return SUBTYPE_FORMALITY[item.subCategory];
  }
  return 2;
}

function colorHarmonyScore(colorsA: string[], colorsB: string[]): number {
  if (!colorsA.length || !colorsB.length) return 0.5;
  let best = 0;
  for (const a of colorsA) {
    for (const b of colorsB) {
      if (a === b) { best = Math.max(best, 0.7); continue; }
      if (NEUTRALS.has(a) || NEUTRALS.has(b)) { best = Math.max(best, 0.8); continue; }
      const harmA = COLOR_HARMONY[a] ?? [];
      if (harmA.includes(b)) { best = Math.max(best, 1.0); continue; }
      const simA = COLOR_SIMILAR[a] ?? [];
      if (simA.includes(b)) { best = Math.max(best, 0.6); continue; }
    }
  }
  return best;
}

function styleAffinityScore(item: ClothingItem, userStyles: string[]): number {
  if (!userStyles.length) return 0;
  let score = 0;

  // Check per-item style tags (from scan detection)
  if (item.styles?.length) {
    const matches = item.styles.filter(s => userStyles.includes(s)).length;
    score += matches;
  } else if (item.subCategory) {
    // Fallback: infer from subCategory
    for (const style of userStyles) {
      const subs = STYLE_SUBTYPES[style] ?? [];
      if (subs.includes(item.subCategory)) score += 1;
    }
  }

  // Also check occasion tags — "formal" pref matches items tagged "Formal"/"Work"
  if (item.occasions?.length) {
    for (const style of userStyles) {
      const matchingOccasions = STYLE_OCCASIONS[style] ?? [];
      if (item.occasions.some(o => matchingOccasions.includes(o))) {
        score += 1;
        break;
      }
    }
  }

  return Math.min(score / Math.max(userStyles.length, 1), 1);
}

function paletteAffinityScore(item: ClothingItem, userColorPalettes: string[]): number {
  if (!userColorPalettes.length || !item.colors?.length) return 0;
  const preferred = userColorPalettes.flatMap(p => PALETTE_COLORS[p] ?? []);
  if (!preferred.length) return 0;
  const matching = item.colors.filter(c => preferred.includes(c)).length;
  return Math.min(matching / item.colors.length, 1);
}

function inferOccasionFromPieces(pieces: ClothingItem[]): string {
  const counts: Record<string, number> = {};
  for (const p of pieces) {
    if (p.occasions?.length) {
      for (const o of p.occasions) counts[o] = (counts[o] ?? 0) + 1;
    }
  }
  if (!Object.keys(counts).length) return 'Casual';
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function outfitStyleCoherence(pieces: ClothingItem[]): number {
  const styleCounts: Record<string, number> = {};
  for (const p of pieces) {
    if (p.styles?.length) {
      for (const st of p.styles) {
        styleCounts[st] = (styleCounts[st] ?? 0) + 1;
      }
    } else if (p.subCategory) {
      for (const [style, subs] of Object.entries(STYLE_SUBTYPES)) {
        if (subs.includes(p.subCategory)) {
          styleCounts[style] = (styleCounts[style] ?? 0) + 1;
        }
      }
    }
  }
  if (!Object.keys(styleCounts).length) return 0.5;
  const maxCount = Math.max(...Object.values(styleCounts));
  return Math.min(maxCount / pieces.length, 1);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface BuildResult {
  outfits: ClothingItem[][];
  noColorMatch: boolean;
  suggestedColors: string[];
  noOccasionMatch: boolean;
  noStyleMatch: boolean;
}

function buildOutfits(
  items: ClothingItem[],
  occasions: string[] = [],
  colors: string[] = [],
  userPrefs: UserPreferences = { styles: [], colors: [] },
  selStyles: string[] = [],
  maxOutfits = MAX_OUTFITS,
  discardHistory: DiscardMap = {},
): BuildResult {
  // ── Occasion filter: just check tags ──
  let pool = items;
  const noOccasionMatch = false;
  const noStyleMatch = false;

  if (occasions.length) {
    const tagged = items.filter(i => itemMatchesOccasion(i, occasions));
    const hasTop = tagged.some(i => i.category === 'Tops' || i.category === 'Dresses' || i.category === 'Jumpsuits');
    const hasBottom = tagged.some(i => i.category === 'Bottoms');
    const canForm = (hasTop && hasBottom) || tagged.some(i => i.category === 'Dresses' || i.category === 'Jumpsuits');
    if (!canForm) {
      return { outfits: [], noColorMatch: false, suggestedColors: [], noOccasionMatch: true, noStyleMatch: false };
    }
    pool = tagged;
  }

  // ── Colour: check if any items even have the selected colors ──
  let noColorMatch = false;
  let suggestedColors: string[] = [];

  if (colors.length) {
    const hasAny = pool.some(i => i.colors?.some(c => colors.includes(c)));
    if (!hasAny) {
      noColorMatch = true;
      const similar = colors.flatMap(c => COLOR_SIMILAR[c] ?? []);
      const inWardrobe = new Set(pool.flatMap(i => i.colors ?? []));
      suggestedColors = [...new Set(similar.filter(c => inWardrobe.has(c)))].slice(0, 4);
      return { outfits: [], noColorMatch, suggestedColors, noOccasionMatch: false, noStyleMatch: false };
    }
  }

  // Determine preference colors (used when no explicit color filter chosen)
  const prefColorNames = userPrefs.colors.flatMap(p => PALETTE_COLORS[p] ?? []);

  // ── Bucket items by slot (use full pool — color filtering happens at outfit level) ──
  const buckets: Record<string, ClothingItem[]> = {};
  for (const item of pool) {
    const slot = CAT_SLOT[item.category] ?? 'other';
    (buckets[slot] ??= []).push(item);
  }

  const tops      = buckets.top      ?? [];
  const bottoms   = buckets.bottom   ?? [];
  const dresses   = buckets.full     ?? [];
  const outerwear = buckets.outerwear ?? [];

  // ── Score and rank outfit combinations ──
  interface ScoredOutfit { pieces: ClothingItem[]; score: number; }
  const candidates: ScoredOutfit[] = [];
  const used = new Set<string>();

  const scoreOutfit = (pieces: ClothingItem[]): number => {
    let score = 0;

    // Color harmony between top and bottom (most important pairing)
    const mainPieces = pieces.filter(p => ['Tops', 'Bottoms', 'Dresses', 'Jumpsuits'].includes(p.category));
    if (mainPieces.length >= 2) {
      const harmonies: number[] = [];
      for (let i = 0; i < mainPieces.length; i++) {
        for (let j = i + 1; j < mainPieces.length; j++) {
          harmonies.push(colorHarmonyScore(mainPieces[i].colors ?? [], mainPieces[j].colors ?? []));
        }
      }
      score += (harmonies.reduce((a, b) => a + b, 0) / harmonies.length) * 30;
    } else if (mainPieces.length === 1) {
      score += 15;
    }


    // Formality coherence — penalize large mismatches
    const formalities = pieces.map(getFormality);
    if (formalities.length >= 2) {
      const maxF = Math.max(...formalities);
      const minF = Math.min(...formalities);
      const diff = maxF - minF;
      score += Math.max(0, 20 - diff * 8);
    }

    // Style preference affinity (combined user prefs + filter styles)
    const combinedStyles = [...new Set([...userPrefs.styles, ...selStyles])];
    if (combinedStyles.length) {
      const affinities = pieces.map(p => styleAffinityScore(p, combinedStyles));
      score += (affinities.reduce((a, b) => a + b, 0) / affinities.length) * 35;
    }

    // User color palette affinity
    if (userPrefs.colors.length) {
      const palAffinities = pieces.map(p => paletteAffinityScore(p, userPrefs.colors));
      score += (palAffinities.reduce((a, b) => a + b, 0) / palAffinities.length) * 25;
    }

    // Color tag match bonus
    if (colors.length) {
      const colorSet = new Set(colors);
      let colorScore = 0;
      for (const p of pieces) {
        if (!p.colors?.length) continue;
        const matchCount = p.colors.filter(c => colorSet.has(c)).length;
        if (matchCount > 0 && matchCount >= p.colors.length / 2) colorScore += 3;
        else if (matchCount > 0) colorScore += 1;
      }
      score += colorScore * 3;
    }

    // Occasion tag match bonus
    if (occasions.length) {
      const allowed = occasions.flatMap(o => OCCASION_MAP[o] ?? [o]);
      const taggedCount = pieces.filter(p => p.occasions?.some(oc => allowed.includes(oc))).length;
      score += taggedCount * 5;
    }

    // Outfit-level style coherence — reward pieces that share a common style
    score += outfitStyleCoherence(pieces) * 15;

    // Variety bonus — prefer different subtypes
    const subtypes = new Set(pieces.map(p => p.subCategory).filter(Boolean));
    score += subtypes.size * 2;

    // Discard penalty — gently reduce score for previously rejected combos
    // Each discard subtracts 5 points, capped at -20 so it never fully blocks
    const comboKey = pieces.map(p => p.id).sort().join(',');
    const discardCount = discardHistory[comboKey] ?? 0;
    if (discardCount > 0) {
      score -= Math.min(discardCount * 5, 20);
    }

    return score;
  };

  const tryAdd = (pieces: ClothingItem[]) => {
    if (pieces.length === 0) return;
    const key = pieces.map(p => p.id).sort().join(',');
    if (used.has(key)) return;
    used.add(key);
    candidates.push({ pieces, score: scoreOutfit(pieces) });
  };

  // Generate dress-based outfits (no vests — only jackets/blazers/coats/trench)
  const dressOuterwear = outerwear.filter(o => o.subCategory !== 'Vest');
  for (const d of shuffle(dresses)) {
    const pieces: ClothingItem[] = [d];
    if (dressOuterwear.length && Math.random() > 0.6) {
      pieces.push(dressOuterwear[Math.floor(Math.random() * dressOuterwear.length)]);
    }
    tryAdd(pieces);
  }

  // Generate top+bottom combos
  for (const t of shuffle(tops)) {
    for (const b of shuffle(bottoms)) {
      const pieces: ClothingItem[] = [t, b];
      if (outerwear.length && Math.random() > 0.7) {
        pieces.push(outerwear[Math.floor(Math.random() * outerwear.length)]);
      }
      tryAdd(pieces);
    }
  }

  // ── Filter outfits by color at outfit level ──
  // If user selected colors: at least one piece in the outfit must have that color
  // If no colors selected but user has palette prefs: at least one piece should match (soft — prefer but don't discard)
  if (colors.length) {
    const colorSet = new Set(colors);
    const filtered = candidates.filter(c =>
      c.pieces.some(p => p.colors?.some(col => colorSet.has(col)))
    );
    candidates.length = 0;
    candidates.push(...filtered);
  } else if (prefColorNames.length) {
    // Boost outfits that contain preference colors (scored higher, not filtered out)
    const prefSet = new Set(prefColorNames);
    for (const c of candidates) {
      const hasPrefColor = c.pieces.some(p => p.colors?.some(col => prefSet.has(col)));
      if (hasPrefColor) c.score += 20;
    }
  }

  // When no filters are selected, use tiered priority:
  // Tier 1: matches BOTH style + colour prefs (+200)
  // Tier 2: matches style OR colour prefs (+100)
  // Tier 3: no preference match (no boost — fills remaining slots)
  const noFiltersActive = !occasions.length && !colors.length && !selStyles.length;
  if (noFiltersActive && (userPrefs.styles.length || userPrefs.colors.length)) {
    const prefColors = userPrefs.colors.flatMap(p => PALETTE_COLORS[p] ?? []);
    const prefSet = new Set(prefColors);
    console.log('[RECO] noFilters mode — userPrefs:', JSON.stringify(userPrefs), '| prefColors:', prefColors);
    console.log('[RECO] candidates count:', candidates.length);
    let tier1 = 0, tier2 = 0, tier3 = 0;
    for (const c of candidates) {
      const styleMatchCount = userPrefs.styles.length
        ? c.pieces.filter(p => styleAffinityScore(p, userPrefs.styles) > 0).length
        : 0;
      const matchesStyle = styleMatchCount >= 1;

      const colorMatchCount = userPrefs.colors.length
        ? c.pieces.filter(p => p.colors?.some(col => prefSet.has(col))).length
        : 0;
      const matchesColor = colorMatchCount >= 1;

      if (matchesStyle && matchesColor) { c.score += 200; tier1++; }
      else if (matchesStyle || matchesColor) { c.score += 100; tier2++; }
      else { tier3++; }

      if (styleMatchCount >= 2) c.score += 30;
      if (colorMatchCount >= 2) c.score += 30;
    }
    console.log(`[RECO] Tier1(style+color): ${tier1}, Tier2(style|color): ${tier2}, Tier3(none): ${tier3}`);
    // Log first few items to understand why matching fails
    const sampleItems = items.slice(0, 5);
    for (const item of sampleItems) {
      const sa = styleAffinityScore(item, userPrefs.styles);
      const cm = item.colors?.some(col => prefSet.has(col)) ?? false;
      console.log(`[RECO] Item "${item.name}" sub=${item.subCategory} styles=${JSON.stringify(item.styles)} occasions=${JSON.stringify(item.occasions)} colors=${JSON.stringify(item.colors)} → styleScore=${sa} colorMatch=${cm}`);
    }
  }

  // Sort by score (best first) and take top N, but ensure variety
  candidates.sort((a, b) => b.score - a.score);

  // Ensure we don't repeat the same top or bottom too often
  const results: ClothingItem[][] = [];
  const topCount: Record<string, number> = {};
  const bottomCount: Record<string, number> = {};

  for (const c of candidates) {
    if (results.length >= maxOutfits) break;
    const topId = c.pieces.find(p => p.category === 'Tops' || p.category === 'Dresses' || p.category === 'Jumpsuits')?.id;
    const botId = c.pieces.find(p => p.category === 'Bottoms')?.id;
    if (topId && (topCount[topId] ?? 0) >= 2) continue;
    if (botId && (bottomCount[botId] ?? 0) >= 2) continue;
    results.push(c.pieces);
    if (topId) topCount[topId] = (topCount[topId] ?? 0) + 1;
    if (botId) bottomCount[botId] = (bottomCount[botId] ?? 0) + 1;
  }

  if (results.length === 0 && colors.length) {
    noColorMatch = true;
    const similar = colors.flatMap(c => COLOR_SIMILAR[c] ?? []);
    const inWardrobe = new Set(pool.flatMap(i => i.colors ?? []));
    suggestedColors = [...new Set(similar.filter(c => inWardrobe.has(c)))].slice(0, 4);
  }

  // Only use the unfiltered fallback when NO filters are active
  if (results.length === 0 && items.length > 0 && !colors.length && !occasions.length) {
    results.push(items.slice(0, 3));
  }
  return { outfits: results.slice(0, maxOutfits), noColorMatch, suggestedColors, noOccasionMatch, noStyleMatch };
}

// ── Outfit card ────────────────────────────────────────────────
function OutfitCard({ outfit }: { outfit: RecommendedOutfit }) {
  const shown = outfit.pieces.slice(0, 4);
  const extra = outfit.pieces.length - 4;

  return (
    <View style={sc.card}>
      <LinearGradient
        colors={['#fde8ed', '#e8f6fb']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={sc.topStripe}
      />
      <View style={sc.piecesRow}>
        {shown.map((p, i) => (
          <View key={p.id} style={[sc.pieceWrap, i > 0 && { marginLeft: -10 }, { zIndex: shown.length - i }]}>
            <Image source={p.image} style={sc.pieceImg} contentFit="cover" cachePolicy="memory-disk" />
          </View>
        ))}
        {extra > 0 && (
          <View style={[sc.pieceWrap, sc.extraBadge, { marginLeft: -10 }]}>
            <Text style={sc.extraTxt}>+{extra}</Text>
          </View>
        )}
      </View>
      <Text style={sc.outfitName}>{outfit.name}</Text>
      <View style={sc.occasionBadge}>
        <Text style={sc.occasionTxt}>{outfit.occasion}</Text>
      </View>
      <View style={sc.divider} />
      <View style={sc.pieceNames}>
        {outfit.pieces.map(p => (
          <Text key={p.id} style={sc.pieceName} numberOfLines={1}>· {p.name}</Text>
        ))}
      </View>
    </View>
  );
}

const sc = StyleSheet.create({
  card: {
    width: '100%', height: CARD_H, borderRadius: 28,
    backgroundColor: 'white', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24,
    gap: 12, overflow: 'hidden', borderWidth: 1.5, borderColor: '#fce8ed',
  },
  topStripe: { position: 'absolute', top: 0, left: 0, right: 0, height: 6, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  piecesRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  pieceWrap: {
    width: 82, height: 82, borderRadius: 16, backgroundColor: '#f9f1f3',
    borderWidth: 2.5, borderColor: 'white',
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 4,
    overflow: 'hidden',
  },
  pieceImg:    { width: '100%', height: '100%' },
  extraBadge:  { alignItems: 'center', justifyContent: 'center', backgroundColor: '#f9f1f3' },
  extraTxt:    { fontSize: 13, fontFamily: 'PlusJakartaSans_700Bold', color: '#c4929a' },
  outfitName:  { fontSize: 26, fontFamily: 'PlusJakartaSans_700Bold', color: '#2d1a1e', textAlign: 'center' },
  occasionBadge: { backgroundColor: '#fff0f4', borderRadius: 100, borderWidth: 1.5, borderColor: '#f8c0c8', paddingHorizontal: 16, paddingVertical: 5, justifyContent: 'center', alignItems: 'center' },
  occasionTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#c4929a', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  divider:     { width: 40, height: 1.5, backgroundColor: '#f3e8ea', borderRadius: 1 },
  pieceNames:  { alignItems: 'center', gap: 3 },
  pieceName:   { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', maxWidth: 260, textAlign: 'center' },
});

// ── Inline date picker ─────────────────────────────────────────
const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTH_LONG  = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_LABELS  = ['Su','Mo','Tu','We','Th','Fr','Sa'];
const todayDate   = new Date();
const todayKey    = `${todayDate.getFullYear()}-${String(todayDate.getMonth()+1).padStart(2,'0')}-${String(todayDate.getDate()).padStart(2,'0')}`;

function DatePickerModal({ visible, onClose, onConfirm }: {
  visible: boolean;
  onClose: () => void;
  onConfirm: (dateKey: string) => void;
}) {
  const [current, setCurrent] = useState(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(null);

  const year = current.getFullYear();
  const month = current.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();
  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  const dk = (day: number) => `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent>
      <Pressable style={dp.overlay} onPress={onClose}>
        <Pressable style={dp.sheet} onPress={() => {}}>
          <View style={dp.handle} />
          <Text style={dp.title}>Pick a Date</Text>
          <Text style={dp.sub}>Choose when to wear this outfit</Text>

          {/* Month nav */}
          <View style={dp.monthRow}>
            <TouchableOpacity onPress={() => setCurrent(new Date(year, month - 1, 1))} style={dp.navBtn} hitSlop={8}>
              <ChevronLeft size={20} color="#374151" />
            </TouchableOpacity>
            <Text style={dp.monthTxt}>{MONTH_LONG[month]} {year}</Text>
            <TouchableOpacity onPress={() => setCurrent(new Date(year, month + 1, 1))} style={dp.navBtn} hitSlop={8}>
              <ChevronRight size={20} color="#374151" />
            </TouchableOpacity>
          </View>

          {/* Day labels */}
          <View style={dp.dayRow}>
            {DAY_LABELS.map(d => <Text key={d} style={dp.dayLabel}>{d}</Text>)}
          </View>

          {/* Grid */}
          <View style={dp.grid}>
            {cells.map((day, i) => {
              if (!day) return <View key={`e-${i}`} style={dp.cell} />;
              const key = dk(day);
              const isSel = key === selected;
              const isToday = key === todayKey;
              const isPast = key < todayKey;
              return (
                <TouchableOpacity
                  key={key} style={dp.cell}
                  onPress={() => setSelected(key)}
                  activeOpacity={0.75}
                >
                  {isSel ? (
                    <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={dp.circle}>
                      <Text style={dp.dayNumSel}>{day}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={[dp.circle, isToday && dp.circleToday]}>
                      <Text style={[dp.dayNum, isToday && dp.dayNumToday]}>{day}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            onPress={() => { if (selected) { onConfirm(selected); onClose(); } }}
            disabled={!selected}
            activeOpacity={0.85}
            style={{ marginTop: 16 }}
          >
            <LinearGradient
              colors={selected ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={dp.confirmBtn}
            >
              <Calendar size={18} color={selected ? 'white' : '#9ca3af'} />
              <Text style={[dp.confirmTxt, !selected && { color: '#9ca3af' }]}>
                {selected ? `Schedule for ${MONTH_LONG[new Date(selected+'T00:00:00').getMonth()]} ${new Date(selected+'T00:00:00').getDate()}` : 'Select a date first'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const dp = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet:      { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  handle:     { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  title:      { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 4 },
  sub:        { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginBottom: 16 },
  monthRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  navBtn:     { padding: 8, borderRadius: 10, backgroundColor: '#f3f4f6' },
  monthTxt:   { fontSize: 16, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  dayRow:     { flexDirection: 'row', marginBottom: 6 },
  dayLabel:   { flex: 1, textAlign: 'center', fontSize: 11, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#9ca3af' },
  grid:       { flexDirection: 'row', flexWrap: 'wrap' },
  cell:       { width: '14.28%', alignItems: 'center', paddingVertical: 3 },
  circle:     { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  circleToday:{ borderWidth: 2, borderColor: '#f8c0c8' },
  circlePast: { opacity: 0.3 },
  dayNum:     { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#374151' },
  dayNumSel:  { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  dayNumToday:{ fontFamily: 'PlusJakartaSans_700Bold', color: '#f8c0c8' },
  dayNumPast: { color: '#9ca3af' },
  confirmBtn: { height: 52, borderRadius: 100, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  confirmTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
});

// ── Main component ─────────────────────────────────────────────
export function OutfitRecommendationsSwipe({
  onNavigate, clothingItems,
  persistedQueue, persistedIdx, persistedLiked, persistedPhase,
  onStateChange, onFavAdded,
}: OutfitRecommendationsSwipeProps) {
  const [phase, setPhase]           = useState<'filter' | 'swiping' | 'finished'>(persistedPhase);
  const [currentIdx, setCurrentIdx] = useState(persistedIdx);
  const [liked, setLiked]           = useState<RecommendedOutfit[]>(persistedLiked);
  const [selOccasions, setSelOccasions] = useState<string[]>([]);
  const [selColors, setSelColors]   = useState<string[]>([]);
  const [selExtraStyles, setSelExtraStyles] = useState<string[]>([]);
  const [queue, setQueue]           = useState<RecommendedOutfit[]>(persistedQueue);
  const [loadError, setLoadError]   = useState<string | null>(null);
  const [filterWarning, setFilterWarning] = useState<{ type: 'color' | 'occasion' | 'style'; suggested: string[] } | null>(null);
  const [userPrefs, setUserPrefs]   = useState<UserPreferences>({ styles: [], colors: [] });

  // Date picker for "Save to Calendar"
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerOutfit, setDatePickerOutfit] = useState<RecommendedOutfit | null>(null);
  const [scheduledDate, setScheduledDate] = useState<string | null>(null);

  // Cache of already-saved item ID sets for duplicate detection
  const savedFavItemSets = useRef<string[][]>([]);
  const savedCalEvents = useRef<{ date: string; itemIds: string[] }[]>([]);

  // Discard history for gentle score penalty
  const { user } = useAuth();
  const [discardMap, setDiscardMap] = useState<DiscardMap>({});

  useEffect(() => {
    if (user?.id) {
      getDiscardHistory(user.id).then(setDiscardMap).catch(() => {});
    }
  }, [user?.id]);

  useEffect(() => {
    getFavourites().then(favs => {
      savedFavItemSets.current = favs.map(f => [...(f.itemIds ?? [])].sort());
    }).catch(() => {});
    getCalendarEvents().then((events: any[]) => {
      savedCalEvents.current = events.map(e => ({ date: e.date, itemIds: (e.itemIds ?? []) as string[] }));
    }).catch(() => {});
    getUserPreferences().then(prefs => {
      setUserPrefs(prefs);
    }).catch(() => {});
  }, []);

  const pan = useRef(new Animated.ValueXY()).current;
  const stateRef = useRef({ currentIdx, queue, liked, phase });
  useEffect(() => { stateRef.current = { currentIdx, queue, liked, phase }; }, [currentIdx, queue, liked, phase]);

  // Sync state up to App.tsx whenever it changes
  useEffect(() => { onStateChange(queue, currentIdx, liked, phase); }, [queue, currentIdx, liked, phase]);

  const rotate = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: ['-12deg', '0deg', '12deg'],
    extrapolate: 'clamp',
  });
  const likeOpacity = pan.x.interpolate({ inputRange: [0, SWIPE_THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeOpacity = pan.x.interpolate({ inputRange: [-SWIPE_THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const isSameFavourite = (itemIds: string[]) => {
    const sorted = [...itemIds].sort().join(',');
    return savedFavItemSets.current.some(s => s.join(',') === sorted);
  };

  const doAdvance = useCallback((dir: 'left' | 'right') => {
    const { currentIdx: idx, queue: q, liked: l } = stateRef.current;
    const outfit = q[idx];
    if (!outfit) return;
    if (dir === 'right') {
      const next = [...l, outfit];
      stateRef.current.liked = next;
      setLiked(next);
      if (isSameFavourite(outfit.itemIds)) {
        crossAlert('Already in favourites', 'This outfit combination is already saved to your favourites.');
      } else {
        savedFavItemSets.current = [...savedFavItemSets.current, [...outfit.itemIds].sort()];
        addFavourite({ name: outfit.name, itemIds: outfit.itemIds, occasion: outfit.occasion })
          .then((saved) => {
            if (onFavAdded) {
              onFavAdded({
                id: saved?.id ?? outfit.id,
                name: outfit.name,
                itemIds: outfit.itemIds,
                occasion: outfit.occasion,
              });
            }
          })
          .catch(() => {});
      }
    } else if (user?.id) {
      recordDiscard(user.id, outfit.itemIds);
      const key = [...outfit.itemIds].sort().join(',');
      setDiscardMap(prev => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
    }
    const toX = dir === 'right' ? width + 100 : -width - 100;
    Animated.timing(pan, { toValue: { x: toX, y: 0 }, duration: 200, useNativeDriver: false }).start(() => {
      pan.setValue({ x: 0, y: 0 });
      const next = idx + 1;
      stateRef.current.currentIdx = next;
      setCurrentIdx(next);
      if (next >= q.length) {
        stateRef.current.phase = 'finished';
        setPhase('finished');
      }
    });
  }, [pan]);

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, g) => {
      if (g.dx > SWIPE_THRESHOLD) doAdvance('right');
      else if (g.dx < -SWIPE_THRESHOLD) doAdvance('left');
      else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false, speed: 20, bounciness: 6 }).start();
    },
  })).current;

  const toggle = (arr: string[], set: (v: string[]) => void, val: string) => {
    setFilterWarning(null);
    set(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);
  };

  const OCCASION_NAMES: Record<string, string[]> = {
    'Casual':   ['Everyday Chic', 'Street Style', 'Fresh Look', 'Easy Everyday', 'Laid-back Look'],
    'Work':     ['Office Chic', 'Power Look', 'Work Ready', 'Smart Style', 'Polished Look'],
    'Formal':   ['Smart Formal', 'Polished Style', 'Elegant Look', 'Classic Combo', 'Refined Style'],
    'Party':    ['Party Ready', 'Night Out', 'Stand Out', 'Glam Up', 'Bold & Bright'],
    'Sports':   ['Active Look', 'Gym Ready', 'Sport Mode', 'Move & Groove', 'Fit & Fresh'],
    'Travel':   ['Travel Ready', 'On-the-Go', 'Jet Set', 'Comfy Chic', 'Explorer Look'],
    'Festive':  ['Festive Look', 'Celebration Style', 'Dressed Up', 'Holiday Glam', 'Special Occasion'],
  };
  const DEFAULT_NAMES = ['Everyday Chic', 'Street Style', 'Smart Casual', 'Fresh Look', 'Easy Style'];

  const startQueue = (outfits: RecommendedOutfit[]) => {
    stateRef.current = { currentIdx: 0, queue: outfits, liked: [], phase: 'swiping' };
    setQueue(outfits); setCurrentIdx(0); setLiked([]); setPhase('swiping');
    setScheduledDate(null);
  };

  const handleStart = () => {
    setLoadError(null);
    setFilterWarning(null);
    const combinedStyles = [...new Set([...userPrefs.styles, ...selExtraStyles])];
    const effectivePrefs: UserPreferences = {
      styles: combinedStyles,
      colors: userPrefs.colors,
    };
    // selExtraStyles = explicitly selected filter styles (not user prefs)
    const result = buildOutfits(clothingItems, selOccasions, selColors, effectivePrefs, selExtraStyles, MAX_OUTFITS, discardMap);
    if (result.noColorMatch) {
      setFilterWarning({ type: 'color', suggested: result.suggestedColors });
      return;
    }
    if (result.noStyleMatch) {
      setFilterWarning({ type: 'style', suggested: [] });
      return;
    }
    if (result.noOccasionMatch) {
      setFilterWarning({ type: 'occasion', suggested: [] });
      return;
    }
    if (!result.outfits.length) { setLoadError('Add at least 2 items from different categories first.'); return; }
    const filterOccasion = selOccasions[0];
    startQueue(result.outfits.map((pieces, i) => {
      const occasion = filterOccasion ?? inferOccasionFromPieces(pieces);
      const namePool = OCCASION_NAMES[occasion] ?? DEFAULT_NAMES;
      return {
        id: String(i + 1),
        name: namePool[i % namePool.length],
        occasion,
        itemIds: pieces.map(p => p.id),
        pieces: pieces.map(p => ({ id: p.id, name: p.name, image: p.image, colors: p.colors ?? [] })),
      };
    }));
  };

  const openDatePicker = (outfit: RecommendedOutfit) => {
    setDatePickerOutfit(outfit);
    setShowDatePicker(true);
  };

  const handleDateConfirmed = (dateKey: string) => {
    if (!datePickerOutfit) return;
    const sorted = [...datePickerOutfit.itemIds].sort().join(',');
    const eventsOnDate = savedCalEvents.current.filter(e => e.date === dateKey);
    const alreadyOnDate = eventsOnDate.some(
      e => [...e.itemIds].sort().join(',') === sorted,
    );
    if (alreadyOnDate) {
      crossAlert('Already scheduled', 'This outfit is already on your calendar for that date.');
      return;
    }
    if (eventsOnDate.length >= 2) {
      crossAlert('Day is full', 'You can only plan up to 2 outfits per day.');
      return;
    }
    savedCalEvents.current = [...savedCalEvents.current, { date: dateKey, itemIds: datePickerOutfit.itemIds }];
    setScheduledDate(dateKey);
    onNavigate('calendar', { ...datePickerOutfit, selectedDate: dateKey });
  };

  const currentOutfit = queue[currentIdx];
  const hasEnoughItems = clothingItems.length >= 2 &&
    new Set(clothingItems.map(i => i.category)).size >= 2;

  // ── Filter phase ───────────────────────────────────────────────
  if (phase === 'filter') return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <View style={{ width: 36, height: 36 }} />
          <Text style={s.headerTitle}>Outfit Recs</Text>
          <View style={{ width: 36, height: 36 }} />
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={s.filterScroll} showsVerticalScrollIndicator={false}>
          <View style={s.filterHero}>
            <Text style={s.filterTitle}>Personalise Your Suggestions</Text>
            <Text style={s.filterSub}>{'Select filters or skip to surprise yourself'}</Text>
          </View>

          <TouchableOpacity
            onPress={() => onNavigate('home:add')}
            style={[s.photoBanner, hasEnoughItems ? s.photoBannerOk : s.photoBannerMissing]}
            activeOpacity={0.8}
          >
            <Text style={s.photoBannerEmoji}>{hasEnoughItems ? '👗' : '➕'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.photoBannerTitle}>
                {hasEnoughItems ? `${clothingItems.length} wardrobe items` : 'No wardrobe items yet'}
              </Text>
              <Text style={s.photoBannerSub}>
                {hasEnoughItems ? "We'll mix outfits from your clothes" : 'Add at least 2 items from different categories'}
              </Text>
            </View>
          </TouchableOpacity>

          {loadError && <View style={s.errorBanner}><Text style={s.errorBannerTxt}>{loadError}</Text></View>}

          {filterWarning && (
            <View style={s.filterWarnBox}>
              {filterWarning.type === 'style' ? (
                <>
                  <Text style={s.filterWarnTitle}>No items match your style preferences</Text>
                  <Text style={s.filterWarnSub}>
                    None of your wardrobe items match your style preferences. Update your style in settings or tap "Show suggestions anyway" to see all outfits.
                  </Text>
                </>
              ) : filterWarning.type === 'color' ? (
                <>
                  <Text style={s.filterWarnTitle}>Not enough items in this palette</Text>
                  <Text style={s.filterWarnSub}>
                    You don't have enough clothes in this colour palette to form a complete outfit. Try a different palette or add more items.
                  </Text>
                  {filterWarning.suggested.length > 0 && (
                    <>
                      <Text style={[s.filterWarnSub, { marginTop: 6 }]}>
                        Similar colours in your wardrobe:
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                        {filterWarning.suggested.map(c => {
                          const col = COLORS.find(x => x.name === c);
                          return (
                            <TouchableOpacity
                              key={c}
                              onPress={() => { setSelColors(prev => [...new Set([...prev, c])]); setFilterWarning(null); }}
                              style={s.filterWarnChip}
                              activeOpacity={0.8}
                            >
                              {col && <View style={[s.filterWarnDot, { backgroundColor: col.value, borderColor: col.value === '#FFFFFF' ? '#e5e7eb' : col.value }]} />}
                              <Text style={s.filterWarnChipTxt}>{c}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </>
                  )}
                </>
              ) : (
                <>
                  <Text style={s.filterWarnTitle}>No items tagged for this occasion</Text>
                  <Text style={s.filterWarnSub}>
                    None of your clothes are tagged for {selOccasions.join(', ')}. Tag items when adding them to get better results.
                  </Text>
                </>
              )}
              <TouchableOpacity
                onPress={() => {
                  setFilterWarning(null);
                  const result = buildOutfits(clothingItems, selOccasions, [], userPrefs, selExtraStyles, MAX_OUTFITS, discardMap);
                  const filterOccasion = selOccasions[0];
                  startQueue(result.outfits.map((pieces, i) => {
                    const occasion = filterOccasion ?? inferOccasionFromPieces(pieces);
                    const namePool = OCCASION_NAMES[occasion] ?? DEFAULT_NAMES;
                    return {
                      id: String(i + 1),
                      name: namePool[i % namePool.length],
                      occasion,
                      itemIds: pieces.map(p => p.id),
                      pieces: pieces.map(p => ({ id: p.id, name: p.name, image: p.image, colors: p.colors ?? [] })),
                    };
                  }));
                }}
                style={s.filterWarnShowBtn}
                activeOpacity={0.8}
              >
                <Text style={s.filterWarnShowTxt}>Show suggestions anyway</Text>
              </TouchableOpacity>
            </View>
          )}

          <Text style={s.filterSectionLabel}>Occasion (optional)</Text>
          <View style={s.chipRow}>
            {OUTFIT_OCCASIONS.map(o => {
              const active = selOccasions.includes(o);
              return (
                <TouchableOpacity key={o} onPress={() => toggle(selOccasions, setSelOccasions, o)} activeOpacity={0.8}>
                  {active
                    ? <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.chip}><Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{o}</Text></LinearGradient>
                    : <View style={s.chip}><Text style={s.chipTxt}>{o}</Text></View>}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[s.filterSectionLabel, { marginTop: 20 }]}>Other Preferences (optional)</Text>
          <Text style={s.filterHint}>Set your main style in Settings. Pick extra vibes here!</Text>
          <View style={s.chipRow}>
            {OTHER_PREFERENCE_OPTIONS.map(opt => {
              const active = selExtraStyles.includes(opt.id);
              return (
                <TouchableOpacity key={opt.id} onPress={() => toggle(selExtraStyles, setSelExtraStyles, opt.id)} activeOpacity={0.8}>
                  {active
                    ? <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.chip}><Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{opt.label}</Text></LinearGradient>
                    : <View style={s.chip}><Text style={s.chipTxt}>{opt.label}</Text></View>}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[s.filterSectionLabel, { marginTop: 20 }]}>Colours (optional)</Text>
          <Text style={s.filterHint}>Pick colours you want in your outfit</Text>
          <View style={s.colorChipRow}>
            {COLORS.map(c => {
              const active = selColors.includes(c.name);
              return (
                <TouchableOpacity
                  key={c.name}
                  onPress={() => toggle(selColors, setSelColors, c.name)}
                  style={[s.colorChip, active && s.colorChipActive]}
                  activeOpacity={0.8}
                >
                  <View style={[s.colorDot, { backgroundColor: c.value, borderColor: c.value === '#FFFFFF' ? '#d1d5db' : c.value }]} />
                  <Text style={[s.colorChipTxt, active && s.colorChipTxtActive]}>{c.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', gap: 12, marginTop: 28 }}>
            <TouchableOpacity onPress={handleStart} disabled={!hasEnoughItems} activeOpacity={0.85} style={{ flex: 1 }}>
              <LinearGradient
                colors={hasEnoughItems ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={s.startBtn}
              >
                <Sparkles size={20} color={hasEnoughItems ? 'white' : '#9ca3af'} />
                <Text style={[s.startBtnTxt, !hasEnoughItems && { color: '#9ca3af' }]}>
                  {hasEnoughItems ? 'Get Suggestions' : 'Add clothes from 2+ categories'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
            {hasEnoughItems && (
              <TouchableOpacity onPress={() => {
                setSelOccasions([]); setSelColors([]); setSelExtraStyles([]);
                setLoadError(null); setFilterWarning(null);
                const result = buildOutfits(clothingItems, [], [], { styles: [], colors: [] }, [], MAX_OUTFITS, discardMap);
                if (!result.outfits.length) { setLoadError('Add at least 2 items from different categories first.'); return; }
                startQueue(result.outfits.map((pieces, i) => {
                  const occasion = inferOccasionFromPieces(pieces);
                  const namePool = OCCASION_NAMES[occasion] ?? DEFAULT_NAMES;
                  return {
                    id: String(i + 1),
                    name: namePool[i % namePool.length],
                    occasion,
                    itemIds: pieces.map(p => p.id),
                    pieces: pieces.map(p => ({ id: p.id, name: p.name, image: p.image, colors: p.colors ?? [] })),
                  };
                }));
              }} activeOpacity={0.85} style={s.skipBtn}>
                <Text style={s.skipBtnTxt}>Surprise Me</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>

        <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />
      </SafeAreaView>
    </View>
  );

  // ── Finished phase ─────────────────────────────────────────────
  if (phase === 'finished') return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <View style={{ width: 36, height: 36 }} />
          <Text style={s.headerTitle}>Outfit Recs</Text>
          <View style={{ width: 36, height: 36 }} />
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24, paddingBottom: 80 }} showsVerticalScrollIndicator={false}>
          <View style={{ alignItems: 'center', marginBottom: 24 }}>
            <Text style={s.finishedTitle}>{`That's all ${queue.length} look${queue.length !== 1 ? 's' : ''}!`}</Text>
            <Text style={s.finishedSub}>
              {liked.length === 0
                ? 'Not feeling any? Try again for fresh combos.'
                : `You loved ${liked.length} outfit${liked.length !== 1 ? 's' : ''} — saved to favourites!`}
            </Text>
          </View>

          {liked.length > 0 && (
            <View style={s.likedList}>
              {liked.map(o => (
                <View key={o.id} style={s.likedRow}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.likedPiecesScroll}>
                    {o.pieces.map(p => (
                      <Image key={p.id} source={p.image} style={s.likedPieceImg} contentFit="cover" cachePolicy="memory-disk" />
                    ))}
                  </ScrollView>
                  <View style={s.likedInfo}>
                    <Text style={s.likedName} numberOfLines={1}>{o.name}</Text>
                    <Text style={s.likedOccasion}>{o.occasion}</Text>
                  </View>
                  <TouchableOpacity onPress={() => openDatePicker(o)} hitSlop={8}>
                    <Calendar size={20} color="#a8d8ea" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <View style={{ gap: 12, marginTop: 24 }}>
            <TouchableOpacity onPress={handleStart} activeOpacity={0.85}>
              <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.startBtn}>
                <Sparkles size={18} color="white" />
                <Text style={s.startBtnTxt}>Get New Suggestions</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { setPhase('filter'); stateRef.current.phase = 'filter'; }}
              activeOpacity={0.8}
              style={s.changeFiltersBtn}
            >
              <Sliders size={16} color="#c4929a" />
              <Text style={s.changeFiltersTxt}>Change Filters</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />

        <DatePickerModal
          visible={showDatePicker}
          onClose={() => setShowDatePicker(false)}
          onConfirm={handleDateConfirmed}
        />
      </SafeAreaView>
    </View>
  );

  // ── Swiping phase ──────────────────────────────────────────────
  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>

        <View style={s.header}>
          <TouchableOpacity onPress={() => { setPhase('filter'); stateRef.current.phase = 'filter'; }} style={s.iconBtn} hitSlop={8}>
            <ChevronLeft size={22} color="#c26b7a" />
          </TouchableOpacity>
          <Text style={s.headerTitle}>Outfit Recs</Text>
          <TouchableOpacity onPress={() => { setPhase('filter'); stateRef.current.phase = 'filter'; }} style={s.iconBtn} hitSlop={8}>
            <Sliders size={20} color="#c26b7a" />
          </TouchableOpacity>
        </View>

        <View style={{ flex: 1 }}>
          <View style={s.dotRow}>
            {queue.map((_, i) => (
              <View key={i} style={[s.dot, i === currentIdx && s.dotActive, i < currentIdx && s.dotDone]} />
            ))}
          </View>

          <View style={s.cardArea}>
            {currentOutfit && (
              <Animated.View
                style={[s.cardWrap, { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] }]}
                {...panResponder.panHandlers}
              >
                <Animated.View style={[s.stamp, s.likeStamp, { opacity: likeOpacity }]}>
                  <Text style={s.stampTxt}>LOVE IT</Text>
                </Animated.View>
                <Animated.View style={[s.stamp, s.nopeStamp, { opacity: nopeOpacity }]}>
                  <Text style={s.stampTxt}>SKIP</Text>
                </Animated.View>
                <OutfitCard outfit={currentOutfit} />
              </Animated.View>
            )}
          </View>

          {currentIdx === 0 && (
            <Text style={s.swipeHint}>{'← Swipe to skip  ·  Swipe to love →'}</Text>
          )}

          <View style={s.swipeBtns}>
            <TouchableOpacity onPress={() => doAdvance('left')} style={s.nopeBtn} activeOpacity={0.8}>
              <XIcon size={28} color="#f87171" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => doAdvance('right')} style={s.likeBtn} activeOpacity={0.8}>
              <Heart size={28} color="#f8c0c8" fill="#f8c0c8" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={() => openDatePicker(currentOutfit)} style={s.saveCalRow} activeOpacity={0.75}>
            <Calendar size={16} color="#a8d8ea" />
            <Text style={s.saveCalTxt}>Save to Calendar</Text>
          </TouchableOpacity>

          <Text style={s.counterTxt}>
            {currentIdx + 1} of {queue.length}
            {queue.length - currentIdx - 1 > 0 ? ` · ${queue.length - currentIdx - 1} remaining` : ''}
          </Text>
        </View>

        <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />

        <DatePickerModal
          visible={showDatePicker}
          onClose={() => setShowDatePicker(false)}
          onConfirm={handleDateConfirmed}
        />

      </SafeAreaView>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 16, backgroundColor: 'white',
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 3,
  },
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  iconBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f9f1f3', alignItems: 'center', justifyContent: 'center' },

  dotRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 12 },
  dot:       { width: 7, height: 7, borderRadius: 4, backgroundColor: '#e5e7eb' },
  dotActive: { backgroundColor: '#f8c0c8', width: 22, borderRadius: 4 },
  dotDone:   { backgroundColor: '#f8c0c8', opacity: 0.35 },

  cardArea: { height: CARD_H + 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  cardWrap: {
    width: '100%', borderRadius: 28, overflow: 'hidden',
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.2, shadowRadius: 24, elevation: 12,
  },
  stamp: {
    position: 'absolute', top: 28, paddingHorizontal: 16, paddingVertical: 6,
    borderRadius: 8, borderWidth: 3, zIndex: 10,
  },
  likeStamp: { right: 20, borderColor: '#f8c0c8', transform: [{ rotate: '15deg' }] },
  nopeStamp: { left: 20,  borderColor: '#9ca3af', transform: [{ rotate: '-15deg' }] },
  stampTxt:  { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#374151' },

  swipeHint: { textAlign: 'center', fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#c4b5bd', marginBottom: 4 },
  swipeBtns: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, paddingVertical: 12 },
  nopeBtn: {
    width: 62, height: 62, borderRadius: 31, backgroundColor: 'white',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: '#fee2e2',
    shadowColor: '#f87171', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 4,
  },
  likeBtn: {
    width: 62, height: 62, borderRadius: 31, backgroundColor: 'white',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: '#fce8ed',
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4,
  },

  saveCalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 },
  saveCalTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#a8d8ea' },
  counterTxt: { textAlign: 'center', fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#c4b5bd', paddingBottom: 6 },

  skipBtn: {
    paddingHorizontal: 20, borderRadius: 100,
    backgroundColor: '#f9f1f3', borderWidth: 1.5, borderColor: '#f8c0c8',
    alignItems: 'center', justifyContent: 'center',
  },
  skipBtnTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#c4929a', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  filterScroll: { padding: 24, paddingBottom: 80 },
  filterHero:   { alignItems: 'center', paddingBottom: 24, gap: 8 },
  filterTitle:  { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#2d1a1e', textAlign: 'center' },
  filterSub:    { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', textAlign: 'center' },
  filterSectionLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', marginBottom: 10 },
  filterHint: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginBottom: 10, marginTop: -4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:    { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100, backgroundColor: '#f3f4f6', justifyContent: 'center', alignItems: 'center' },
  chipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  photoBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1.5 },
  photoBannerOk:      { backgroundColor: '#f9f1f3', borderColor: '#f8c0c8' },
  photoBannerMissing: { backgroundColor: '#f9fafb', borderColor: '#e5e7eb' },
  photoBannerEmoji:   { fontSize: 28 },
  photoBannerTitle:   { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  photoBannerSub:     { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginTop: 2 },

  errorBanner: { backgroundColor: '#fff5f5', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#fecaca', marginBottom: 16 },
  errorBannerTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#ef4444' },

  startBtn: {
    height: 56, borderRadius: 100, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 6,
  },
  startBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  finishedEmoji: { fontSize: 56, marginBottom: 12 },
  finishedTitle: { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#2d1a1e', marginBottom: 6 },
  finishedSub:   { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginBottom: 8, textAlign: 'center' },
  likedList:     { width: '100%', gap: 10 },
  likedRow: {
    backgroundColor: 'white', borderRadius: 16, padding: 12,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 2,
    gap: 10, borderWidth: 1, borderColor: '#fce8ed',
  },
  likedPiecesScroll: { flexGrow: 0 },
  likedPieceImg:     { width: 52, height: 52, borderRadius: 10, marginRight: 6 },
  likedInfo:         { gap: 2 },
  likedName:         { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: '#374151' },
  likedOccasion:     { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af' },

  overlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet:       { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetTitle:  { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 6 },
  sheetSub:    { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },

  filterWarnBox: {
    backgroundColor: '#fff8f0', borderRadius: 16, padding: 16,
    borderWidth: 1.5, borderColor: '#fed7aa', marginBottom: 16, gap: 4,
  },
  filterWarnTitle: { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: '#92400e' },
  filterWarnSub:   { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#78350f' },
  filterWarnChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100,
    backgroundColor: 'white', borderWidth: 1.5, borderColor: '#fed7aa',
  },
  filterWarnDot:     { width: 12, height: 12, borderRadius: 6, borderWidth: 1 },
  filterWarnChipTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#92400e', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  filterWarnShowBtn: {
    marginTop: 10, alignSelf: 'flex-start',
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 100,
    backgroundColor: '#f97316',
  },
  filterWarnShowTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_700Bold', color: 'white', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  changeFiltersBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 100,
    backgroundColor: '#f9f1f3', borderWidth: 1.5, borderColor: '#f8c0c8',
  },
  changeFiltersTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#c4929a', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  colorChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  colorChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 100,
    backgroundColor: '#f3f4f6', borderWidth: 1.5, borderColor: '#e5e7eb',
  },
  colorChipActive: {
    backgroundColor: '#f9f1f3', borderColor: '#f8c0c8',
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 4, elevation: 2,
  },
  colorDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  colorChipTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  colorChipTxtActive: { fontFamily: 'PlusJakartaSans_700Bold', color: '#c4929a' },
});

// src/components/OutfitRecommendationsSwipe.tsx
import { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Alert,
  Animated, PanResponder, Dimensions, SafeAreaView, Modal,
  Pressable, Image, ScrollView, Platform, StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, X as XIcon, Sparkles, Sliders, Calendar, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import { addFavourite, getFavourites, getCalendarEvents } from '../services/api';
import { OUTFIT_OCCASIONS, COLORS } from '../constants/wardrobe';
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
}

// ── Slot mapping ───────────────────────────────────────────────
type SlotKey = 'top' | 'bottom' | 'full' | 'outerwear' | 'shoes' | 'bag' | 'acc' | 'other';
const CAT_SLOT: Record<string, SlotKey> = {
  Tops: 'top', Bottoms: 'bottom', Dresses: 'full',
  Outerwear: 'outerwear', Shoes: 'shoes', Bags: 'bag', Accessories: 'acc',
};

// ── Client-side outfit builder ─────────────────────────────────
const OCCASION_MAP: Record<string, string[]> = {
  'Casual':     ['Casual', 'Weekend', 'Travel'],
  'Formal':     ['Work/Office', 'Formal'],
  'Party':      ['Party', 'Evening Out'],
  'Date Night': ['Date Night', 'Evening Out'],
  'Workout':    ['Workout'],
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

// Subcategories (exact values from wardrobe.ts SUB_CATEGORIES) excluded per occasion
const OCCASION_EXCLUDED_SUBCATS: Record<string, string[]> = {
  // Formal/work: no casualwear or activewear
  'Formal':     ['Shorts', 'T-Shirt', 'Tank Top', 'Hoodie', 'Joggers', 'Leggings'],
  // Party: no activewear/lounge
  'Party':      ['Joggers', 'Leggings', 'Hoodie'],
  // Date Night: nothing casual/sporty
  'Date Night': ['Shorts', 'Joggers', 'Leggings', 'Hoodie', 'T-Shirt', 'Tank Top'],
  'Casual':     [],
  'Workout':    [],
};

// For Workout we whitelist — only these subcategories are appropriate
const WORKOUT_ALLOWED_SUBCATS = new Set([
  'T-Shirt', 'Tank Top', 'Hoodie', 'Shorts', 'Leggings', 'Joggers', 'Sneakers',
]);
// If item has no subCategory, allow these categories for Workout
const WORKOUT_ALLOWED_CATS = new Set(['Tops', 'Bottoms', 'Shoes', 'Bags', 'Accessories']);

function itemMatchesOccasion(item: ClothingItem, occasions: string[]): boolean {
  if (!occasions.length) return true;
  if (!item.occasions?.length) return true;
  const allowed = occasions.flatMap(o => OCCASION_MAP[o] ?? [o]);
  return item.occasions.some(oc => allowed.includes(oc));
}

function itemSuitsOccasion(item: ClothingItem, occasions: string[]): boolean {
  if (!occasions.length) return true;
  for (const occ of occasions) {
    if (occ === 'Workout') {
      if (item.subCategory) {
        if (!WORKOUT_ALLOWED_SUBCATS.has(item.subCategory)) return false;
      } else if (!WORKOUT_ALLOWED_CATS.has(item.category)) {
        return false;
      }
    } else {
      const excluded = OCCASION_EXCLUDED_SUBCATS[occ] ?? [];
      if (item.subCategory && excluded.includes(item.subCategory)) return false;
    }
  }
  return true;
}

interface BuildResult {
  outfits: ClothingItem[][];
  noColorMatch: boolean;
  suggestedColors: string[];
  noOccasionMatch: boolean;
}

function buildOutfits(
  items: ClothingItem[],
  occasions: string[] = [],
  colors: string[] = [],
  maxOutfits = MAX_OUTFITS,
): BuildResult {
  // ── Garment-type filter (hard rules, independent of user tags) ──
  const garmentFiltered = occasions.length
    ? items.filter(i => itemSuitsOccasion(i, occasions))
    : items;
  // Fall back to full wardrobe if rules eliminate too many items
  const afterGarment = garmentFiltered.length >= 2 ? garmentFiltered : items;

  // ── Occasion tag filter ──────────────────────────────────────────
  const occasionFiltered = occasions.length
    ? afterGarment.filter(i => itemMatchesOccasion(i, occasions))
    : afterGarment;
  const noOccasionMatch = occasions.length > 0 &&
    occasionFiltered.filter(i => i.occasions?.length).length === 0;
  const pool = occasionFiltered.length >= 2 ? occasionFiltered : afterGarment;

  // ── Colour filter ───────────────────────────────────────────────
  let colorPool = pool;
  let noColorMatch = false;
  let suggestedColors: string[] = [];

  if (colors.length) {
    const strict = pool.filter(i => i.colors?.some(c => colors.includes(c)));
    if (strict.length < 2) {
      noColorMatch = true;
      const similar = colors.flatMap(c => COLOR_SIMILAR[c] ?? []);
      const inWardrobe = new Set(pool.flatMap(i => i.colors ?? []));
      suggestedColors = [...new Set(similar.filter(c => inWardrobe.has(c)))].slice(0, 4);
      // Don't filter — use occasion pool so we still show something
    } else {
      colorPool = strict;
    }
  }

  // ── Sort buckets — colour matches first ─────────────────────────
  const sortBucket = (arr: ClothingItem[]) => {
    const withScore = arr.map(i => ({
      i,
      score: colors.length ? (i.colors?.filter(c => colors.includes(c)).length ?? 0) : 0,
    }));
    withScore.sort((a, b) => b.score - a.score || Math.random() - 0.5);
    return withScore.map(x => x.i);
  };

  const buckets: Record<string, ClothingItem[]> = {};
  for (const item of colorPool) {
    const slot = CAT_SLOT[item.category] ?? 'other';
    (buckets[slot] ??= []).push(item);
  }

  const tops    = sortBucket(buckets.top      ?? []);
  const bottoms = sortBucket(buckets.bottom   ?? []);
  const dresses = sortBucket(buckets.full     ?? []);
  const shoes   = sortBucket(buckets.shoes    ?? []);
  const bags    = sortBucket(buckets.bag      ?? []);

  const results: ClothingItem[][] = [];
  const used = new Set<string>();

  const add = (pieces: ClothingItem[]) => {
    const key = pieces.map(p => p.id).sort().join(',');
    if (used.has(key) || pieces.length === 0) return;
    used.add(key);
    results.push(pieces);
  };

  for (const d of dresses) {
    if (results.length >= maxOutfits) break;
    const pieces: ClothingItem[] = [d];
    if (shoes[0]) pieces.push(shoes[0]);
    if (bags[0])  pieces.push(bags[0]);
    add(pieces);
  }
  for (const t of tops) {
    for (const b of bottoms) {
      if (results.length >= maxOutfits) break;
      const pieces: ClothingItem[] = [t, b];
      if (shoes[0]) pieces.push(shoes[0]);
      if (bags[0])  pieces.push(bags[0]);
      add(pieces);
    }
    if (results.length >= maxOutfits) break;
  }
  if (results.length === 0 && items.length > 0) add(items.slice(0, 3));
  return { outfits: results.slice(0, maxOutfits), noColorMatch, suggestedColors, noOccasionMatch };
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
            <Image source={{ uri: p.image }} style={sc.pieceImg} resizeMode="cover" />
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
  occasionBadge: { backgroundColor: '#fff0f4', borderRadius: 100, borderWidth: 1.5, borderColor: '#f8c0c8', paddingHorizontal: 16, paddingVertical: 5 },
  occasionTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#c4929a' },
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
                  onPress={() => !isPast && setSelected(key)}
                  activeOpacity={isPast ? 1 : 0.75}
                >
                  {isSel ? (
                    <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={dp.circle}>
                      <Text style={dp.dayNumSel}>{day}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={[dp.circle, isToday && dp.circleToday, isPast && dp.circlePast]}>
                      <Text style={[dp.dayNum, isToday && dp.dayNumToday, isPast && dp.dayNumPast]}>{day}</Text>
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
  onStateChange,
}: OutfitRecommendationsSwipeProps) {
  const [phase, setPhase]           = useState<'filter' | 'swiping' | 'finished'>(persistedPhase);
  const [currentIdx, setCurrentIdx] = useState(persistedIdx);
  const [liked, setLiked]           = useState<RecommendedOutfit[]>(persistedLiked);
  const [selOccasions, setSelOccasions] = useState<string[]>([]);
  const [selColors, setSelColors]   = useState<string[]>([]);
  const [queue, setQueue]           = useState<RecommendedOutfit[]>(persistedQueue);
  const [loadError, setLoadError]   = useState<string | null>(null);
  const [filterWarning, setFilterWarning] = useState<{ type: 'color' | 'occasion'; suggested: string[] } | null>(null);

  // Date picker for "Save to Calendar"
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerOutfit, setDatePickerOutfit] = useState<RecommendedOutfit | null>(null);
  const [scheduledDate, setScheduledDate] = useState<string | null>(null);

  // Cache of already-saved item ID sets for duplicate detection
  const savedFavItemSets = useRef<string[][]>([]);
  const savedCalEvents = useRef<{ date: string; itemIds: string[] }[]>([]);

  useEffect(() => {
    getFavourites().then(favs => {
      savedFavItemSets.current = favs.map(f => [...(f.itemIds ?? [])].sort());
    }).catch(() => {});
    getCalendarEvents().then((events: any[]) => {
      savedCalEvents.current = events.map(e => ({ date: e.date, itemIds: (e.itemIds ?? []) as string[] }));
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
        Alert.alert('Already in favourites', 'This outfit combination is already saved to your favourites.');
      } else {
        savedFavItemSets.current = [...savedFavItemSets.current, [...outfit.itemIds].sort()];
        addFavourite({ name: outfit.name, itemIds: outfit.itemIds, occasion: outfit.occasion }).catch(() => {});
      }
    }
    const toX = dir === 'right' ? width + 100 : -width - 100;
    Animated.timing(pan, { toValue: { x: toX, y: 0 }, duration: 260, useNativeDriver: false }).start(() => {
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
      else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
    },
  })).current;

  const toggle = (arr: string[], set: (v: string[]) => void, val: string) => {
    setFilterWarning(null);
    set(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);
  };

  const OCCASION_NAMES: Record<string, string[]> = {
    'Casual':     ['Weekend Casual', 'Everyday Chic', 'Street Style', 'Fresh Look', 'Easy Everyday'],
    'Formal':     ['Office Chic', 'Power Look', 'Smart Formal', 'Polished Style', 'Work Ready'],
    'Party':      ['Party Ready', 'Night Out', 'Festive Look', 'Stand Out', 'Glam Up'],
    'Date Night': ['Date Night Look', 'Romantic Vibes', 'Evening Elegance', 'Soft Glam', 'Night In Style'],
    'Workout':    ['Active Look', 'Gym Ready', 'Sport Mode', 'Move & Groove', 'Fit & Fresh'],
  };
  const DEFAULT_NAMES = ['Everyday Chic', 'Street Style', 'Weekend Casual', 'Smart Casual', 'Fresh Look'];

  const startQueue = (outfits: RecommendedOutfit[]) => {
    stateRef.current = { currentIdx: 0, queue: outfits, liked: [], phase: 'swiping' };
    setQueue(outfits); setCurrentIdx(0); setLiked([]); setPhase('swiping');
    setScheduledDate(null);
  };

  const handleStart = () => {
    setLoadError(null);
    setFilterWarning(null);
    const result = buildOutfits(clothingItems, selOccasions, selColors);
    if (!result.outfits.length) { setLoadError('Add at least 2 items from different categories first.'); return; }
    if (result.noColorMatch) {
      setFilterWarning({ type: 'color', suggested: result.suggestedColors });
      return;
    }
    if (result.noOccasionMatch) {
      setFilterWarning({ type: 'occasion', suggested: [] });
      return;
    }
    const occasion = selOccasions[0] ?? 'Casual';
    const namePool = OCCASION_NAMES[occasion] ?? DEFAULT_NAMES;
    startQueue(result.outfits.map((pieces, i) => ({
      id: String(i + 1),
      name: namePool[i % namePool.length],
      occasion,
      itemIds: pieces.map(p => p.id),
      pieces: pieces.map(p => ({ id: p.id, name: p.name, image: p.image, colors: p.colors ?? [] })),
    })));
  };

  const openDatePicker = (outfit: RecommendedOutfit) => {
    setDatePickerOutfit(outfit);
    setShowDatePicker(true);
  };

  const handleDateConfirmed = (dateKey: string) => {
    if (!datePickerOutfit) return;
    const sorted = [...datePickerOutfit.itemIds].sort().join(',');
    const alreadyOnDate = savedCalEvents.current.some(
      e => e.date === dateKey && [...e.itemIds].sort().join(',') === sorted,
    );
    if (alreadyOnDate) {
      Alert.alert('Already scheduled', 'This outfit is already on your calendar for that date.');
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
      <SafeAreaView style={{ flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }}>
        <View style={s.header}>
          <View style={{ width: 40 }} />
          <Text style={s.headerTitle}>Outfit Recs</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={s.filterScroll} showsVerticalScrollIndicator={false}>
          <View style={s.filterHero}>
            <Text style={s.filterTitle}>Personalise Your Suggestions</Text>
            <Text style={s.filterSub}>{'Select filters or skip to surprise yourself ✨'}</Text>
          </View>

          <TouchableOpacity
            onPress={() => onNavigate('scan')}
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
              {filterWarning.type === 'color' ? (
                <>
                  <Text style={s.filterWarnTitle}>No matching items found</Text>
                  <Text style={s.filterWarnSub}>
                    None of your wardrobe items are tagged with {selColors.join(', ')}.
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
                              onPress={() => { setSelColors([c]); setFilterWarning(null); }}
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
                  const result = buildOutfits(clothingItems, [], []);
                  const occasion = selOccasions[0] ?? 'Casual';
                  const namePool = OCCASION_NAMES[occasion] ?? DEFAULT_NAMES;
                  startQueue(result.outfits.map((pieces, i) => ({
                    id: String(i + 1),
                    name: namePool[i % namePool.length],
                    occasion,
                    itemIds: pieces.map(p => p.id),
                    pieces: pieces.map(p => ({ id: p.id, name: p.name, image: p.image, colors: p.colors ?? [] })),
                  })));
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

          <Text style={[s.filterSectionLabel, { marginTop: 20 }]}>Colour Preference (optional)</Text>
          <View style={s.colorFilterRow}>
            {COLORS.map(c => {
              const active = selColors.includes(c.name);
              return (
                <TouchableOpacity
                  key={c.name}
                  onPress={() => toggle(selColors, setSelColors, c.name)}
                  style={s.colorFilterItem}
                  activeOpacity={0.8}
                >
                  <View style={[
                    s.colorFilterCircle,
                    { backgroundColor: c.value, borderColor: c.value === '#FFFFFF' ? '#e5e7eb' : c.value },
                    active && s.colorFilterCircleActive,
                  ]}>
                    {active && (
                      <View style={s.colorFilterCheck}>
                        <Text style={{ color: c.value === '#FFFFFF' || c.value === '#FBBF24' ? '#374151' : 'white', fontSize: 10, fontFamily: 'PlusJakartaSans_700Bold' }}>✓</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[s.colorFilterLabel, active && s.colorFilterLabelActive]} numberOfLines={1}>{c.name}</Text>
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
              <TouchableOpacity onPress={() => { setSelOccasions([]); setSelColors([]); handleStart(); }} activeOpacity={0.85} style={s.skipBtn}>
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
      <SafeAreaView style={{ flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }}>
        <View style={s.header}>
          <View style={{ width: 40 }} />
          <Text style={s.headerTitle}>Outfit Recs</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 80 }} showsVerticalScrollIndicator={false}>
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
                      <Image key={p.id} source={{ uri: p.image }} style={s.likedPieceImg} resizeMode="cover" />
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
      <SafeAreaView style={{ flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }}>

        <View style={s.header}>
          <TouchableOpacity onPress={() => { setPhase('filter'); stateRef.current.phase = 'filter'; }} style={s.iconBtn} hitSlop={8}>
            <ChevronLeft size={22} color="#c26b7a" />
          </TouchableOpacity>
          <Text style={s.headerTitle}>Outfit Recs</Text>
          <TouchableOpacity onPress={() => { setPhase('filter'); stateRef.current.phase = 'filter'; }} style={s.iconBtn} hitSlop={8}>
            <Sliders size={20} color="#c26b7a" />
          </TouchableOpacity>
        </View>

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
  iconBtn: { padding: 8, borderRadius: 10, backgroundColor: '#f9f1f3' },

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
  skipBtnTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#c4929a' },

  filterScroll: { padding: 24, paddingBottom: 80 },
  filterHero:   { alignItems: 'center', paddingBottom: 24, gap: 8 },
  filterTitle:  { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#2d1a1e', textAlign: 'center' },
  filterSub:    { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', textAlign: 'center' },
  filterSectionLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:    { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100, backgroundColor: '#f3f4f6' },
  chipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', textAlign: 'center' },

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
  startBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },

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
  filterWarnChipTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#92400e' },
  filterWarnShowBtn: {
    marginTop: 10, alignSelf: 'flex-start',
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 100,
    backgroundColor: '#f97316',
  },
  filterWarnShowTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },

  changeFiltersBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 100,
    backgroundColor: '#f9f1f3', borderWidth: 1.5, borderColor: '#f8c0c8',
  },
  changeFiltersTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#c4929a' },

  colorFilterRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  colorFilterItem: { alignItems: 'center', gap: 4, width: (width - 48 - 60) / 7 },
  colorFilterCircle: {
    width: 34, height: 34, borderRadius: 17, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  colorFilterCircleActive: {
    borderWidth: 3, borderColor: '#374151',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.18, shadowRadius: 4, elevation: 4,
  },
  colorFilterCheck: { alignItems: 'center', justifyContent: 'center' },
  colorFilterLabel: { fontSize: 8, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', textAlign: 'center' },
  colorFilterLabelActive: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold' },
});

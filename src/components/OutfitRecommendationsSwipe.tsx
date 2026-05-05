// src/components/OutfitRecommendationsSwipe.tsx
import { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, PanResponder, Dimensions, SafeAreaView, Modal,
  Pressable, Image, ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, X as XIcon, Sparkles, Sliders, Calendar, ChevronLeft } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import { addFavourite } from '../services/api';
import { OUTFIT_OCCASIONS } from '../constants/wardrobe';
import type { ClothingItem } from '../../App';

const { width } = Dimensions.get('window');
const SWIPE_THRESHOLD = width * 0.3;
const CARD_H = 420;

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
}

// ── Slot mapping ───────────────────────────────────────────────
type SlotKey = 'top' | 'bottom' | 'full' | 'outerwear' | 'shoes' | 'bag' | 'acc' | 'other';
const CAT_SLOT: Record<string, SlotKey> = {
  Tops: 'top', Bottoms: 'bottom', Dresses: 'full',
  Outerwear: 'outerwear', Shoes: 'shoes', Bags: 'bag', Accessories: 'acc',
};

// ── Client-side outfit builder ─────────────────────────────────
function buildOutfits(items: ClothingItem[], maxOutfits = 8): ClothingItem[][] {
  const buckets: Record<string, ClothingItem[]> = {};
  for (const item of items) {
    const slot = CAT_SLOT[item.category] ?? 'other';
    (buckets[slot] ??= []).push(item);
  }
  const shuffle = (arr: ClothingItem[]) => [...arr].sort(() => Math.random() - 0.5);
  const tops    = shuffle(buckets.top      ?? []);
  const bottoms = shuffle(buckets.bottom   ?? []);
  const dresses = shuffle(buckets.full     ?? []);
  const shoes   = shuffle(buckets.shoes    ?? []);
  const bags    = shuffle(buckets.bag      ?? []);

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
  return results.slice(0, maxOutfits);
}

// ── Outfit card — soft neutral design ─────────────────────────
function OutfitCard({ outfit }: { outfit: RecommendedOutfit }) {
  const shown = outfit.pieces.slice(0, 4);
  const extra = outfit.pieces.length - 4;

  return (
    <View style={sc.card}>
      {/* Subtle top accent stripe */}
      <LinearGradient
        colors={['#fde8ed', '#e8f6fb']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={sc.topStripe}
      />

      {/* Piece images */}
      <View style={sc.piecesRow}>
        {shown.map((p, i) => (
          <View
            key={p.id}
            style={[sc.pieceWrap, i > 0 && { marginLeft: -10 }, { zIndex: shown.length - i }]}
          >
            <Image source={{ uri: p.image }} style={sc.pieceImg} resizeMode="cover" />
          </View>
        ))}
        {extra > 0 && (
          <View style={[sc.pieceWrap, sc.extraBadge, { marginLeft: -10 }]}>
            <Text style={sc.extraTxt}>+{extra}</Text>
          </View>
        )}
      </View>

      {/* Outfit name */}
      <Text style={sc.outfitName}>{outfit.name}</Text>

      {/* Occasion badge */}
      <View style={sc.occasionBadge}>
        <Text style={sc.occasionTxt}>{outfit.occasion}</Text>
      </View>

      {/* Divider */}
      <View style={sc.divider} />

      {/* Piece names list */}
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
    backgroundColor: 'white',
    alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24,
    gap: 12, overflow: 'hidden',
    borderWidth: 1.5, borderColor: '#fce8ed',
  },
  topStripe: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 6,
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
  },
  piecesRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginBottom: 4,
  },
  pieceWrap: {
    width: 82, height: 82, borderRadius: 16,
    backgroundColor: '#f9f1f3',
    borderWidth: 2.5, borderColor: 'white',
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 4,
    overflow: 'hidden',
  },
  pieceImg:   { width: '100%', height: '100%' },
  extraBadge: {
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#f9f1f3',
  },
  extraTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_700Bold', color: '#c4929a' },
  outfitName: {
    fontSize: 26, fontFamily: 'PlusJakartaSans_700Bold', color: '#2d1a1e',
    textAlign: 'center',
  },
  occasionBadge: {
    backgroundColor: '#fff0f4', borderRadius: 100, borderWidth: 1.5, borderColor: '#f8c0c8',
    paddingHorizontal: 16, paddingVertical: 5,
  },
  occasionTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#c4929a' },
  divider:     { width: 40, height: 1.5, backgroundColor: '#f3e8ea', borderRadius: 1 },
  pieceNames:  { alignItems: 'center', gap: 3 },
  pieceName:   { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', maxWidth: 260, textAlign: 'center' },
});

// ── Main component ─────────────────────────────────────────────
export function OutfitRecommendationsSwipe({ onNavigate, clothingItems }: OutfitRecommendationsSwipeProps) {
  const [phase, setPhase]           = useState<'filter' | 'swiping' | 'finished'>('filter');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [liked, setLiked]           = useState<RecommendedOutfit[]>([]);
  const [selOccasions, setSelOccasions] = useState<string[]>([]);
  const [queue, setQueue]           = useState<RecommendedOutfit[]>([]);
  const [showCalModal, setShowCalModal] = useState(false);
  const [calOutfit, setCalOutfit]   = useState<RecommendedOutfit | null>(null);
  const [loadError, setLoadError]   = useState<string | null>(null);

  const pan = useRef(new Animated.ValueXY()).current;

  // Keep a ref that always has the latest idx + queue so panResponder closure doesn't go stale
  const stateRef = useRef({ currentIdx: 0, queue: [] as RecommendedOutfit[], liked: [] as RecommendedOutfit[] });
  useEffect(() => { stateRef.current = { currentIdx, queue, liked }; }, [currentIdx, queue, liked]);

  const rotate = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: ['-12deg', '0deg', '12deg'],
    extrapolate: 'clamp',
  });
  const likeOpacity = pan.x.interpolate({ inputRange: [0, SWIPE_THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeOpacity = pan.x.interpolate({ inputRange: [-SWIPE_THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const doAdvance = useCallback((dir: 'left' | 'right') => {
    const { currentIdx: idx, queue: q, liked: l } = stateRef.current;
    const outfit = q[idx];
    if (!outfit) return;

    if (dir === 'right') {
      const next = [...l, outfit];
      stateRef.current.liked = next;
      setLiked(next);
      addFavourite({ name: outfit.name, itemIds: outfit.itemIds, occasion: outfit.occasion }).catch(() => {});
    }

    const toX = dir === 'right' ? width + 100 : -width - 100;
    Animated.timing(pan, { toValue: { x: toX, y: 0 }, duration: 260, useNativeDriver: false }).start(() => {
      pan.setValue({ x: 0, y: 0 });
      const next = idx + 1;
      stateRef.current.currentIdx = next;
      setCurrentIdx(next);
      if (next >= q.length) setPhase('finished');
    });
  }, [pan]);

  // panResponder reads from stateRef so it never needs to be recreated
  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, g) => {
      if (g.dx > SWIPE_THRESHOLD) doAdvance('right');
      else if (g.dx < -SWIPE_THRESHOLD) doAdvance('left');
      else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
    },
  })).current;

  const toggle = (arr: string[], set: (v: string[]) => void, val: string) =>
    set(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);

  const startQueue = (outfits: RecommendedOutfit[]) => {
    stateRef.current = { currentIdx: 0, queue: outfits, liked: [] };
    setQueue(outfits);
    setCurrentIdx(0);
    setLiked([]);
    setPhase('swiping');
  };

  const handleStart = () => {
    setLoadError(null);
    const rawOutfits = buildOutfits(clothingItems);
    if (!rawOutfits.length) { setLoadError('Add at least 2 wardrobe items first.'); return; }
    const NAMES = ['Everyday Chic', 'Street Style', 'Weekend Casual', 'Smart Casual', 'Fresh Look', 'Effortless Glam', 'Golden Hour', 'City Cool'];
    startQueue(rawOutfits.map((pieces, i) => ({
      id: String(i + 1),
      name: NAMES[i % NAMES.length],
      occasion: selOccasions[0] ?? 'Casual',
      itemIds: pieces.map(p => p.id),
      pieces: pieces.map(p => ({ id: p.id, name: p.name, image: p.image, colors: p.colors ?? [] })),
    })));
  };

  const currentOutfit = queue[currentIdx];
  const hasEnoughItems = clothingItems.length >= 2;

  // ── Filter phase ───────────────────────────────────────────────
  if (phase === 'filter') return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.header}>
          <View style={{ width: 40 }} />
          <View style={s.headerTitleWrap}>
            <Text style={s.headerTitle}>Outfit Recs</Text>
            <Text style={s.headerSub}>Styled from your wardrobe</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={s.filterScroll} showsVerticalScrollIndicator={false}>
          <View style={s.filterHero}>
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.filterIcon}>
              <Sparkles size={28} color="white" />
            </LinearGradient>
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
                {hasEnoughItems ? "We'll mix outfits from your clothes" : 'Add at least 2 items to get recommendations'}
              </Text>
            </View>
          </TouchableOpacity>

          {loadError && (
            <View style={s.errorBanner}>
              <Text style={s.errorBannerTxt}>{loadError}</Text>
            </View>
          )}

          <Text style={s.filterSectionLabel}>Occasion (optional)</Text>
          <View style={s.chipRow}>
            {OUTFIT_OCCASIONS.map(o => {
              const active = selOccasions.includes(o);
              return (
                <TouchableOpacity key={o} onPress={() => toggle(selOccasions, setSelOccasions, o)} activeOpacity={0.8}>
                  {active ? (
                    <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.chip}>
                      <Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{o}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={s.chip}><Text style={s.chipTxt}>{o}</Text></View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', gap: 12, marginTop: 36 }}>
            <TouchableOpacity onPress={handleStart} disabled={!hasEnoughItems} activeOpacity={0.85} style={{ flex: 1 }}>
              <LinearGradient
                colors={hasEnoughItems ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={s.startBtn}
              >
                <Sparkles size={20} color={hasEnoughItems ? 'white' : '#9ca3af'} />
                <Text style={[s.startBtnTxt, !hasEnoughItems && { color: '#9ca3af' }]}>
                  {hasEnoughItems ? 'Get Suggestions' : 'Add clothes first'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>

            {hasEnoughItems && (
              <TouchableOpacity
                onPress={() => { setSelOccasions([]); handleStart(); }}
                activeOpacity={0.85}
                style={s.skipBtn}
              >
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
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.header}>
          <View style={{ width: 40 }} />
          <View style={s.headerTitleWrap}>
            <Text style={s.headerTitle}>Outfit Recs</Text>
            <Text style={s.headerSub}>Styled from your wardrobe</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 80 }} showsVerticalScrollIndicator={false}>
          <View style={{ alignItems: 'center', marginBottom: 24 }}>
            <Text style={s.finishedEmoji}>✨</Text>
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
                  <TouchableOpacity onPress={() => { setCalOutfit(o); setShowCalModal(true); }} hitSlop={8}>
                    <Calendar size={20} color="#a8d8ea" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <TouchableOpacity onPress={handleStart} activeOpacity={0.85} style={{ marginTop: 24 }}>
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.startBtn}>
              <Sparkles size={18} color="white" />
              <Text style={s.startBtnTxt}>Get New Suggestions</Text>
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>

        <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />

        <Modal visible={showCalModal} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowCalModal(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <Text style={s.sheetTitle}>Schedule Outfit</Text>
              {calOutfit && <Text style={s.sheetSub}>"{calOutfit.name}" — open calendar to pick a date</Text>}
              <TouchableOpacity onPress={() => { setShowCalModal(false); onNavigate('calendar', calOutfit); }} activeOpacity={0.85} style={{ marginTop: 20 }}>
                <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.startBtn}>
                  <Calendar size={18} color="white" />
                  <Text style={s.startBtnTxt}>Open Calendar</Text>
                </LinearGradient>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </View>
  );

  // ── Swiping phase ──────────────────────────────────────────────
  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>

        <View style={s.header}>
          <TouchableOpacity onPress={() => setPhase('filter')} style={s.iconBtn} hitSlop={8}>
            <ChevronLeft size={22} color="#c26b7a" />
          </TouchableOpacity>
          <View style={s.headerTitleWrap}>
            <Text style={s.headerTitle}>Outfit Recs</Text>
            <Text style={s.headerSub}>{currentIdx + 1} of {queue.length} suggestions</Text>
          </View>
          <TouchableOpacity onPress={() => setPhase('filter')} style={s.iconBtn} hitSlop={8}>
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

        <TouchableOpacity onPress={() => { setCalOutfit(currentOutfit); setShowCalModal(true); }} style={s.saveCalRow} activeOpacity={0.75}>
          <Calendar size={16} color="#a8d8ea" />
          <Text style={s.saveCalTxt}>Save to Calendar</Text>
        </TouchableOpacity>

        <Text style={s.counterTxt}>
          {currentIdx + 1} of {queue.length}
          {queue.length - currentIdx - 1 > 0 ? ` · ${queue.length - currentIdx - 1} remaining` : ''}
        </Text>

        <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />

        <Modal visible={showCalModal} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowCalModal(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <Text style={s.sheetTitle}>Schedule Outfit</Text>
              {calOutfit && <Text style={s.sheetSub}>"{calOutfit.name}" — open calendar to pick a date</Text>}
              <TouchableOpacity onPress={() => { setShowCalModal(false); onNavigate('calendar', calOutfit); }} activeOpacity={0.85} style={{ marginTop: 20 }}>
                <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.startBtn}>
                  <Calendar size={18} color="white" />
                  <Text style={s.startBtnTxt}>Open Calendar</Text>
                </LinearGradient>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>

      </SafeAreaView>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14, backgroundColor: 'white',
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 3,
  },
  headerTitleWrap: { alignItems: 'center', gap: 1 },
  headerTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  headerSub:   { fontSize: 11, fontFamily: 'PlusJakartaSans_500Medium', color: '#9ca3af' },
  iconBtn: { padding: 8, borderRadius: 10, backgroundColor: '#f9f1f3' },

  dotRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 12 },
  dot:       { width: 7, height: 7, borderRadius: 4, backgroundColor: '#e5e7eb' },
  dotActive: { backgroundColor: '#f8c0c8', width: 22, borderRadius: 4 },
  dotDone:   { backgroundColor: '#f8c0c8', opacity: 0.35 },

  cardArea: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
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

  // Filter
  filterScroll: { padding: 24, paddingBottom: 80 },
  filterHero:   { alignItems: 'center', paddingBottom: 24, gap: 12 },
  filterIcon:   { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  filterTitle:  { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#2d1a1e' },
  filterSub:    { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', textAlign: 'center' },
  filterSectionLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:    { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100, backgroundColor: '#f3f4f6' },
  chipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },

  photoBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1.5,
  },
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

  // Finished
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

  // Modal
  overlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet:       { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetTitle:  { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 6 },
  sheetSub:    { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
});

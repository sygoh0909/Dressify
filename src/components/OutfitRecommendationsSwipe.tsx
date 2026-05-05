// src/components/OutfitRecommendationsSwipe.tsx
// Swipe-style outfit recommendations — client-side, no body photo, styled card layout
import { useState, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, PanResponder, Dimensions, SafeAreaView, Modal,
  Pressable, Image, ScrollView, Alert,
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

// ── Slot mapping (mirrors WardrobePage) ───────────────────────
type SlotKey = 'top' | 'bottom' | 'full' | 'outerwear' | 'shoes' | 'bag' | 'acc' | 'other';
const CAT_SLOT: Record<string, SlotKey> = {
  Tops: 'top', Bottoms: 'bottom', Dresses: 'full',
  Outerwear: 'outerwear', Shoes: 'shoes', Bags: 'bag', Accessories: 'acc',
};

// ── Color → hex map ────────────────────────────────────────────
const COLOR_HEX: Record<string, string> = {
  Black: '#1f2937', White: '#f9fafb', Gray: '#9ca3af', Beige: '#d4c5b9',
  Brown: '#92705a', Pink: '#f8c0c8', Red: '#ef4444', Orange: '#f97316',
  Yellow: '#fbbf24', Green: '#10b981', Blue: '#3b82f6', Navy: '#1e3a8a',
  Purple: '#a855f7', Lavender: '#c4b5fd',
};
const DARK_COLORS = new Set(['Black', 'Navy', 'Brown']);
const DEFAULT_GRAD: [string, string] = ['#fde8ed', '#e8f6fb'];

function getGradient(pieces: RecommendedOutfit['pieces']): [string, string] {
  const colors: string[] = [];
  for (const p of pieces) {
    for (const c of (p.colors ?? [])) {
      if (COLOR_HEX[c] && !colors.includes(c)) colors.push(c);
      if (colors.length >= 2) break;
    }
    if (colors.length >= 2) break;
  }
  if (colors.length === 0) return DEFAULT_GRAD;
  const top    = COLOR_HEX[colors[0]] ?? DEFAULT_GRAD[0];
  const bottom = colors[1] ? COLOR_HEX[colors[1]] ?? DEFAULT_GRAD[1]
    : DARK_COLORS.has(colors[0]) ? DEFAULT_GRAD[1] : DEFAULT_GRAD[0];
  return [top, bottom];
}

// ── Client-side outfit builder ─────────────────────────────────
function buildOutfits(items: ClothingItem[], maxOutfits = 3): ClothingItem[][] {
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

// ── Styled outfit card ─────────────────────────────────────────
function OutfitStyleCard({ outfit }: { outfit: RecommendedOutfit }) {
  const grad = getGradient(outfit.pieces);
  const shown  = outfit.pieces.slice(0, 4);
  const extra  = outfit.pieces.length - 4;

  return (
    <LinearGradient
      colors={[grad[0], grad[1]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.4, y: 1 }}
      style={sc.card}
    >
      {/* Piece images row */}
      <View style={sc.piecesRow}>
        {shown.map((p, i) => (
          <View
            key={p.id}
            style={[
              sc.pieceWrap,
              i > 0 && { marginLeft: -8 },
              { zIndex: shown.length - i },
            ]}
          >
            <Image
              source={{ uri: p.image }}
              style={sc.pieceImg}
              resizeMode="contain"
            />
          </View>
        ))}
        {extra > 0 && (
          <View style={[sc.pieceWrap, sc.extraBadge, { marginLeft: -8 }]}>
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

      {/* Piece names */}
      <View style={sc.pieceNames}>
        {outfit.pieces.map(p => (
          <Text key={p.id} style={sc.pieceName} numberOfLines={1}>{p.name}</Text>
        ))}
      </View>

      {/* Color dots */}
      {outfit.pieces.some(p => (p.colors ?? []).length > 0) && (
        <View style={sc.colorDots}>
          {Array.from(
            new Set(outfit.pieces.flatMap(p => p.colors ?? []))
          ).slice(0, 6).map(c => (
            <View
              key={c}
              style={[
                sc.colorDot,
                { backgroundColor: COLOR_HEX[c] ?? '#ccc' },
                c === 'White' && { borderWidth: 1, borderColor: '#e5e7eb' },
              ]}
            />
          ))}
        </View>
      )}
    </LinearGradient>
  );
}

const sc = StyleSheet.create({
  card: {
    width: '100%', height: CARD_H, borderRadius: 24,
    alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 20, paddingVertical: 28, gap: 14,
  },
  piecesRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginBottom: 8,
  },
  pieceWrap: {
    width: 80, height: 80, borderRadius: 12,
    backgroundColor: 'white',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 4, elevation: 4,
    overflow: 'hidden',
  },
  pieceImg:   { width: '100%', height: '100%' },
  extraBadge: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.4)' },
  extraTxt:   { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  outfitName: {
    fontSize: 28, fontFamily: 'PlusJakartaSans_700Bold', color: 'white',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.18)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4,
  },
  occasionBadge: {
    backgroundColor: 'rgba(255,255,255,0.28)',
    paddingHorizontal: 14, paddingVertical: 5,
    borderRadius: 100,
  },
  occasionTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white' },
  pieceNames:  { alignItems: 'center', gap: 2 },
  pieceName:   { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: 'rgba(255,255,255,0.88)', maxWidth: 260, textAlign: 'center' },
  colorDots:   { flexDirection: 'row', gap: 6, marginTop: 4 },
  colorDot:    { width: 14, height: 14, borderRadius: 7 },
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
  const rotate = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: ['-12deg', '0deg', '12deg'],
    extrapolate: 'clamp',
  });
  const likeOpacity = pan.x.interpolate({ inputRange: [0, SWIPE_THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeOpacity = pan.x.interpolate({ inputRange: [-SWIPE_THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const advanceCard = useCallback((dir: 'left' | 'right') => {
    const toX = dir === 'right' ? width + 100 : -width - 100;
    Animated.timing(pan, { toValue: { x: toX, y: 0 }, duration: 260, useNativeDriver: false }).start(() => {
      pan.setValue({ x: 0, y: 0 });
      setCurrentIdx(prev => {
        const next = prev + 1;
        if (next >= queue.length) { setPhase('finished'); return prev; }
        return next;
      });
    });
  }, [queue.length, pan]);

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, g) => {
      if (g.dx > SWIPE_THRESHOLD) handleLike('right');
      else if (g.dx < -SWIPE_THRESHOLD) handleLike('left');
      else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
    },
  })).current;

  const toggle = (arr: string[], set: (v: string[]) => void, val: string) =>
    set(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);

  const handleStart = () => {
    setLoadError(null);
    const rawOutfits = buildOutfits(clothingItems);
    if (!rawOutfits.length) {
      setLoadError('Add at least 2 wardrobe items first.');
      return;
    }
    const NAMES = ['Everyday Chic', 'Street Style', 'Weekend Casual', 'Smart Casual', 'Fresh Look', 'Effortless Glam'];
    const mapped: RecommendedOutfit[] = rawOutfits.map((pieces, i) => ({
      id: String(i + 1),
      name: NAMES[i % NAMES.length],
      occasion: selOccasions[0] ?? 'Casual',
      itemIds: pieces.map(p => p.id),
      pieces: pieces.map(p => ({
        id: p.id,
        name: p.name,
        image: p.image,
        colors: p.colors ?? [],
      })),
    }));
    setQueue(mapped);
    setCurrentIdx(0);
    setLiked([]);
    setPhase('swiping');
  };

  const saveLikedOutfit = async (outfit: RecommendedOutfit) => {
    try {
      await addFavourite({
        name: outfit.name,
        itemIds: outfit.itemIds,
        occasion: outfit.occasion,
      });
    } catch {
      // silently fail — favourite still shows in the session
    }
  };

  const handleLike = useCallback((dir: 'left' | 'right') => {
    if (dir === 'right') {
      const outfit = queue[currentIdx];
      setLiked(p => [...p, outfit]);
      saveLikedOutfit(outfit);
    }
    const toX = dir === 'right' ? width + 100 : -width - 100;
    Animated.timing(pan, { toValue: { x: toX, y: 0 }, duration: 260, useNativeDriver: false }).start(() => {
      pan.setValue({ x: 0, y: 0 });
      setCurrentIdx(prev => {
        const next = prev + 1;
        if (next >= queue.length) { setPhase('finished'); return prev; }
        return next;
      });
    });
  }, [currentIdx, queue, pan]);

  const currentOutfit = queue[currentIdx];
  const hasEnoughItems = clothingItems.length >= 2;

  // ── Filter phase ───────────────────────────────────────────────
  if (phase === 'filter') return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <LinearGradient
          colors={['#fde8ed', '#e8f6fb']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={s.header}
        >
          <View style={{ width: 40 }} />
          <View style={s.headerTitleWrap}>
            <Text style={s.headerTitle}>Outfit Recs</Text>
            <Text style={s.headerSub}>AI picks outfits from your wardrobe</Text>
          </View>
          <View style={{ width: 40 }} />
        </LinearGradient>

        <ScrollView contentContainerStyle={s.filterScroll} showsVerticalScrollIndicator={false}>
          <View style={s.filterHero}>
            <LinearGradient
              colors={['#f8c0c8', '#a8d8ea']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={s.filterIcon}
            >
              <Sparkles size={28} color="white" />
            </LinearGradient>
            <Text style={s.filterTitle}>Personalise Your Suggestions</Text>
            <Text style={s.filterSub}>{"Select filters or skip to surprise yourself ✨"}</Text>
          </View>

          {/* Wardrobe status */}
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
                {hasEnoughItems
                  ? "We'll mix outfits from your clothes"
                  : 'Add at least 2 items to get recommendations'}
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
                <TouchableOpacity
                  key={o}
                  onPress={() => toggle(selOccasions, setSelOccasions, o)}
                  activeOpacity={0.8}
                >
                  {active ? (
                    <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.chip}>
                      <Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{o}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={s.chip}>
                      <Text style={s.chipTxt}>{o}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', gap: 12, marginTop: 36 }}>
            <TouchableOpacity
              onPress={handleStart}
              disabled={!hasEnoughItems}
              activeOpacity={0.85}
              style={{ flex: 1 }}
            >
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
                onPress={() => {
                  setSelOccasions([]);
                  // start with no occasion filter
                  const rawOutfits = buildOutfits(clothingItems);
                  if (!rawOutfits.length) return;
                  const NAMES = ['Everyday Chic', 'Street Style', 'Weekend Casual', 'Smart Casual', 'Fresh Look', 'Effortless Glam'];
                  const mapped = rawOutfits.map((pieces, i) => ({
                    id: String(i + 1), name: NAMES[i % NAMES.length], occasion: 'Casual',
                    itemIds: pieces.map(p => p.id),
                    pieces: pieces.map(p => ({ id: p.id, name: p.name, image: p.image, colors: p.colors ?? [] })),
                  }));
                  setQueue(mapped); setCurrentIdx(0); setLiked([]); setPhase('swiping');
                }}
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
        <LinearGradient
          colors={['#fde8ed', '#e8f6fb']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={s.header}
        >
          <View style={{ width: 40 }} />
          <View style={s.headerTitleWrap}>
            <Text style={s.headerTitle}>Outfit Recs</Text>
            <Text style={s.headerSub}>AI picks outfits from your wardrobe</Text>
          </View>
          <View style={{ width: 40 }} />
        </LinearGradient>

        <ScrollView
          contentContainerStyle={{ padding: 24, paddingBottom: 80 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ alignItems: 'center', marginBottom: 24 }}>
            <Text style={s.finishedEmoji}>✨</Text>
            <Text style={s.finishedTitle}>{"That's all 3 looks!"}</Text>
            <Text style={s.finishedSub}>
              {liked.length === 0
                ? "Not feeling any? Try again for fresh combos."
                : `You loved ${liked.length} outfit${liked.length !== 1 ? 's' : ''} — saved to favourites!`}
            </Text>
          </View>

          {liked.length > 0 && (
            <View style={s.likedList}>
              {liked.map(o => (
                <View key={o.id} style={s.likedRow}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={s.likedPiecesScroll}
                  >
                    {o.pieces.map(p => (
                      <Image
                        key={p.id}
                        source={{ uri: p.image }}
                        style={s.likedPieceImg}
                        resizeMode="cover"
                      />
                    ))}
                  </ScrollView>
                  <View style={s.likedInfo}>
                    <Text style={s.likedName} numberOfLines={1}>{o.name}</Text>
                    <Text style={s.likedOccasion}>{o.occasion}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => { setCalOutfit(o); setShowCalModal(true); }}
                    hitSlop={8}
                  >
                    <Calendar size={20} color="#a8d8ea" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <TouchableOpacity
            onPress={() => { setCurrentIdx(0); setLiked([]); setPhase('filter'); }}
            activeOpacity={0.85}
            style={{ marginTop: 24 }}
          >
            <LinearGradient
              colors={['#f8c0c8', '#a8d8ea']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={s.startBtn}
            >
              <Sparkles size={18} color="white" />
              <Text style={s.startBtnTxt}>Get 3 New Suggestions</Text>
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>

        <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />

        <Modal visible={showCalModal} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowCalModal(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <Text style={s.sheetTitle}>Schedule Outfit</Text>
              {calOutfit && (
                <Text style={s.sheetSub}>"{calOutfit.name}" — open calendar to pick a date</Text>
              )}
              <TouchableOpacity
                onPress={() => { setShowCalModal(false); onNavigate('calendar', calOutfit); }}
                activeOpacity={0.85}
                style={{ marginTop: 20 }}
              >
                <LinearGradient
                  colors={['#f8c0c8', '#a8d8ea']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={s.startBtn}
                >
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

        <LinearGradient
          colors={['#fde8ed', '#e8f6fb']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={s.header}
        >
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
        </LinearGradient>

        <View style={s.dotRow}>
          {queue.map((_, i) => (
            <View
              key={i}
              style={[s.dot, i === currentIdx && s.dotActive, i < currentIdx && s.dotDone]}
            />
          ))}
        </View>

        <View style={s.cardArea}>
          {currentOutfit && (
            <Animated.View
              style={[
                s.cardWrap,
                { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] },
              ]}
              {...panResponder.panHandlers}
            >
              <Animated.View style={[s.stamp, s.likeStamp, { opacity: likeOpacity }]}>
                <Text style={s.stampTxt}>LOVE IT</Text>
              </Animated.View>
              <Animated.View style={[s.stamp, s.nopeStamp, { opacity: nopeOpacity }]}>
                <Text style={s.stampTxt}>SKIP</Text>
              </Animated.View>

              <OutfitStyleCard outfit={currentOutfit} />
            </Animated.View>
          )}
        </View>

        {currentIdx === 0 && (
          <Text style={s.swipeHint}>{'← Swipe to skip  ·  Swipe to love →'}</Text>
        )}

        <View style={s.swipeBtns}>
          <TouchableOpacity onPress={() => handleLike('left')} style={s.nopeBtn} activeOpacity={0.8}>
            <XIcon size={28} color="#f87171" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleLike('right')} style={s.likeBtn} activeOpacity={0.8}>
            <Heart size={28} color="#f8c0c8" fill="#f8c0c8" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => { setCalOutfit(currentOutfit); setShowCalModal(true); }}
          style={s.saveCalRow}
          activeOpacity={0.75}
        >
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
              {calOutfit && (
                <Text style={s.sheetSub}>"{calOutfit.name}" — open calendar to pick a date</Text>
              )}
              <TouchableOpacity
                onPress={() => { setShowCalModal(false); onNavigate('calendar', calOutfit); }}
                activeOpacity={0.85}
                style={{ marginTop: 20 }}
              >
                <LinearGradient
                  colors={['#f8c0c8', '#a8d8ea']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={s.startBtn}
                >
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
    paddingHorizontal: 16, paddingVertical: 14,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.18, shadowRadius: 6, elevation: 4,
  },
  headerTitleWrap: { alignItems: 'center', gap: 1 },
  headerTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c2d3a' },
  headerSub:   { fontSize: 11, fontFamily: 'PlusJakartaSans_500Medium', color: '#c26b7a' },
  iconBtn: { padding: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.6)' },

  dotRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 10 },
  dot:       { width: 8, height: 8, borderRadius: 4, backgroundColor: '#e5e7eb' },
  dotActive: { backgroundColor: '#f8c0c8', width: 24, borderRadius: 4 },
  dotDone:   { backgroundColor: '#10B981' },

  cardArea: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  cardWrap: {
    width: '100%', borderRadius: 24, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.15, shadowRadius: 24, elevation: 12,
  },
  stamp: {
    position: 'absolute', top: 28, paddingHorizontal: 18, paddingVertical: 7,
    borderRadius: 8, borderWidth: 3.5, zIndex: 10,
  },
  likeStamp: { right: 20, borderColor: '#4ade80', transform: [{ rotate: '15deg' }] },
  nopeStamp: { left: 20,  borderColor: '#f87171', transform: [{ rotate: '-15deg' }] },
  stampTxt:  { fontSize: 26, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },

  swipeHint: {
    textAlign: 'center', fontSize: 12,
    fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginBottom: 4,
  },
  swipeBtns: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, paddingVertical: 12 },
  nopeBtn: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: 'white',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#f87171', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 5,
  },
  likeBtn: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: 'white',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5,
  },
  calBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: 'white',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 3,
  },

  saveCalRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 6,
  },
  saveCalTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#a8d8ea' },
  counterTxt: {
    textAlign: 'center', fontSize: 12,
    fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af',
    paddingBottom: 6,
  },
  skipBtn: {
    paddingHorizontal: 20, borderRadius: 100,
    backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center',
  },
  skipBtnTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#6b7280' },

  // Filter
  filterScroll: { padding: 24, paddingBottom: 80 },
  filterHero:   { alignItems: 'center', paddingBottom: 24, gap: 12 },
  filterIcon:   { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  filterTitle:  { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a' },
  filterSub:    { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', textAlign: 'center' },
  filterSectionLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:    { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100, backgroundColor: '#f3f4f6' },
  chipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },

  photoBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1.5,
  },
  photoBannerOk:      { backgroundColor: '#f0fdf4', borderColor: '#86efac' },
  photoBannerMissing: { backgroundColor: '#fff5f8', borderColor: '#f8c0c8' },
  photoBannerEmoji:   { fontSize: 28 },
  photoBannerTitle:   { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  photoBannerSub:     { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginTop: 2 },

  errorBanner: {
    backgroundColor: '#fff5f5', borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: '#fecaca', marginBottom: 16,
  },
  errorBannerTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#ef4444' },

  startBtn: {
    height: 56, borderRadius: 100, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6,
  },
  startBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },

  // Finished
  finishedEmoji: { fontSize: 64, marginBottom: 16 },
  finishedTitle: { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a', marginBottom: 8 },
  finishedSub:   { fontSize: 15, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', marginBottom: 8 },
  likedList:     { width: '100%', gap: 10 },
  likedRow: {
    backgroundColor: 'white', borderRadius: 16, padding: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
    gap: 10,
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

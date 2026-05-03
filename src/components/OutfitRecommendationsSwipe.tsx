import { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, PanResponder, Dimensions, SafeAreaView, Modal,
  Pressable, Image, ActivityIndicator, ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, X as XIcon, Sparkles, Sliders, Calendar, ChevronLeft } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import { getBodyPhoto } from '../services/storage';
import { OUTFIT_OCCASIONS, SEASONS } from '../constants/wardrobe';
import type { ClothingItem } from '../../App';

const { width, height } = Dimensions.get('window');
const SWIPE_THRESHOLD = width * 0.3;
const PHOTO_H = height * 0.52;

// ── Same overlay zones as WardrobePage ────────────────────────
type SlotKey = 'top' | 'bottom' | 'full' | 'outerwear' | 'shoes' | 'bag' | 'acc';

const OVERLAY_ZONES: Record<SlotKey, { top: number; left: number; width: number; height: number }> = {
  full:      { top: 0.08, left: 0.08, width: 0.84, height: 0.70 },
  outerwear: { top: 0.07, left: 0.06, width: 0.88, height: 0.52 },
  top:       { top: 0.10, left: 0.10, width: 0.80, height: 0.40 },
  bottom:    { top: 0.48, left: 0.10, width: 0.80, height: 0.36 },
  shoes:     { top: 0.82, left: 0.15, width: 0.70, height: 0.16 },
  bag:       { top: 0.45, left: 0.62, width: 0.34, height: 0.28 },
  acc:       { top: 0.04, left: 0.62, width: 0.30, height: 0.18 },
};

const CAT_TO_SLOT: Record<string, SlotKey> = {
  Tops: 'top', Bottoms: 'bottom', Dresses: 'full',
  Outerwear: 'outerwear', Shoes: 'shoes', Bags: 'bag', Accessories: 'acc',
};

// ── Recommended outfit shape ──────────────────────────────────
interface RecommendedOutfit {
  id: string;
  name: string;
  occasion: string;
  pieces: ClothingItem[];  // all items in this outfit
}

// ── Generate 3 outfit combinations from wardrobe ─────────────
function generateRecommendations(items: ClothingItem[], occasion: string): RecommendedOutfit[] {
  const byCategory = (cat: string) => items.filter(i => i.category === cat);
  const pick = <T,>(arr: T[]): T | undefined => arr[Math.floor(Math.random() * arr.length)];

  const tops       = byCategory('Tops');
  const bottoms    = byCategory('Bottoms');
  const dresses    = byCategory('Dresses');
  const outerwear  = byCategory('Outerwear');
  const shoes      = byCategory('Shoes');
  const bags       = byCategory('Bags');
  const accs       = byCategory('Accessories');

  const results: RecommendedOutfit[] = [];
  const usedCombos = new Set<string>();

  const makeOutfit = (pieces: (ClothingItem | undefined)[], label: string): RecommendedOutfit | null => {
    const valid = pieces.filter(Boolean) as ClothingItem[];
    if (valid.length < 2) return null;
    const key = valid.map(p => p.id).sort().join('-');
    if (usedCombos.has(key)) return null;
    usedCombos.add(key);
    return { id: key, name: label, occasion, pieces: valid };
  };

  // Strategy A: top + bottom (+ optional shoes/bag)
  const shuffledTops    = [...tops].sort(() => Math.random() - 0.5);
  const shuffledBottoms = [...bottoms].sort(() => Math.random() - 0.5);
  const shuffledDresses = [...dresses].sort(() => Math.random() - 0.5);

  const topBottomNames = ['Everyday Chic', 'Street Style', 'Weekend Casual', 'Smart Casual', 'Fresh Look'];
  const dressNames     = ['Dress to Impress', 'Effortless Glam', 'Boho Dream', 'Soft & Sweet'];

  for (let i = 0; i < shuffledTops.length && results.length < 3; i++) {
    for (let j = 0; j < shuffledBottoms.length && results.length < 3; j++) {
      const outfit = makeOutfit(
        [shuffledTops[i], shuffledBottoms[j], pick(shoes), pick(bags)],
        topBottomNames[results.length] ?? 'My Look',
      );
      if (outfit) results.push(outfit);
    }
  }

  // Strategy B: dress (+ optional shoes/acc/bag)
  for (let i = 0; i < shuffledDresses.length && results.length < 3; i++) {
    const outfit = makeOutfit(
      [shuffledDresses[i], pick(shoes), pick(bags), pick(accs)],
      dressNames[results.length] ?? 'Dress Look',
    );
    if (outfit) results.push(outfit);
  }

  // Strategy C: outerwear + top + bottom if still short
  const shuffledOuter = [...outerwear].sort(() => Math.random() - 0.5);
  for (let i = 0; i < shuffledOuter.length && results.length < 3; i++) {
    const outfit = makeOutfit(
      [shuffledOuter[i], pick(tops), pick(bottoms), pick(shoes)],
      ['Layered Look', 'Power Outfit', 'Cozy Layers'][results.length] ?? 'Layered',
    );
    if (outfit) results.push(outfit);
  }

  return results.slice(0, 3);
}

// ── Overlay component ─────────────────────────────────────────
// Each garment PNG (transparent background) replaces the matching zone
// on the body photo. A solid backdrop covers the original clothing first.
function ClothingOverlay({ pieces, photoH, photoW }: { pieces: ClothingItem[]; photoH: number; photoW: number }) {
  const renderOrder: SlotKey[] = ['full', 'bottom', 'top', 'outerwear', 'shoes', 'bag', 'acc'];
  const slotMap: Partial<Record<SlotKey, ClothingItem>> = {};
  for (const piece of pieces) {
    const slot = CAT_TO_SLOT[piece.category];
    if (slot && !slotMap[slot]) slotMap[slot] = piece;
  }

  return (
    <>
      {renderOrder.map(slot => {
        const item = slotMap[slot];
        if (!item) return null;
        const zone = OVERLAY_ZONES[slot];
        const top   = zone.top   * photoH;
        const left  = zone.left  * photoW;
        const zoneW = zone.width * photoW;
        const zoneH = zone.height * photoH;

        return (
          <View key={slot} style={{ position: 'absolute', top, left, width: zoneW, height: zoneH }}>
            {/* Solid cover hides the original clothing in this zone */}
            <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(245,240,240,0.92)', borderRadius: 6 }} />
            <Image
              source={{ uri: item.image }}
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
            />
          </View>
        );
      })}
    </>
  );
}

// ── Outfit card: full-width body photo with clothes overlaid ──
function OutfitCard({ outfit, bodyPhoto }: { outfit: RecommendedOutfit; bodyPhoto: string | null }) {
  const cardW = width - 32; // card has 16px horizontal margin each side

  if (!bodyPhoto) {
    return (
      <View style={[card.noPhoto, { height: PHOTO_H }]}>
        <Text style={card.noPhotoEmoji}>👗</Text>
        <Text style={card.noPhotoTitle}>{outfit.name}</Text>
        <Text style={card.noPhotoHint}>Upload a photo in Mix & Match{'\n'}to see outfits on you!</Text>
      </View>
    );
  }

  return (
    <View style={{ width: '100%', height: PHOTO_H, position: 'relative' }}>
      <Image source={{ uri: bodyPhoto }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      <ClothingOverlay pieces={outfit.pieces} photoH={PHOTO_H} photoW={cardW} />
    </View>
  );
}

const card = StyleSheet.create({
  noPhoto: {
    width: '100%', backgroundColor: '#fde8ed',
    alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24,
  },
  noPhotoEmoji: { fontSize: 64 },
  noPhotoTitle: { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a' },
  noPhotoHint: {
    fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium', color: '#f8c0c8',
    textAlign: 'center', marginTop: 8,
    backgroundColor: 'rgba(248,192,200,0.12)', paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 100,
  },
});

// ── Props ─────────────────────────────────────────────────────
interface OutfitRecommendationsSwipeProps {
  onNavigate: (page: string, data?: any) => void;
  clothingItems: ClothingItem[];
}

// ── Main component ─────────────────────────────────────────────
export function OutfitRecommendationsSwipe({ onNavigate, clothingItems }: OutfitRecommendationsSwipeProps) {
  const [phase, setPhase]       = useState<'filter' | 'swiping' | 'finished'>('filter');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [liked, setLiked]       = useState<RecommendedOutfit[]>([]);
  const [selOccasions, setSelOccasions] = useState<string[]>([]);
  const [selSeasons, setSelSeasons]     = useState<string[]>([]);
  const [queue, setQueue]       = useState<RecommendedOutfit[]>([]);
  const [showCalModal, setShowCalModal] = useState(false);
  const [calOutfit, setCalOutfit]       = useState<RecommendedOutfit | null>(null);
  const [bodyPhoto, setBodyPhoto]       = useState<string | null>(null);
  const [photoLoading, setPhotoLoading] = useState(true);

  useEffect(() => {
    getBodyPhoto().then(uri => { setBodyPhoto(uri); setPhotoLoading(false); });
  }, []);

  const pan = useRef(new Animated.ValueXY()).current;
  const rotate = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: ['-12deg', '0deg', '12deg'],
    extrapolate: 'clamp',
  });
  const likeOpacity = pan.x.interpolate({ inputRange: [0, SWIPE_THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeOpacity = pan.x.interpolate({ inputRange: [-SWIPE_THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const doSwipe = useCallback((dir: 'left' | 'right') => {
    const toX = dir === 'right' ? width + 100 : -width - 100;
    if (dir === 'right') setLiked(p => [...p, queue[currentIdx]]);
    Animated.timing(pan, { toValue: { x: toX, y: 0 }, duration: 260, useNativeDriver: false }).start(() => {
      pan.setValue({ x: 0, y: 0 });
      const next = currentIdx + 1;
      if (next >= queue.length) setPhase('finished');
      else setCurrentIdx(next);
    });
  }, [currentIdx, queue, pan]);

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, g) => {
      if (g.dx > SWIPE_THRESHOLD) doSwipe('right');
      else if (g.dx < -SWIPE_THRESHOLD) doSwipe('left');
      else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
    },
  })).current;

  const toggle = (arr: string[], set: (v: string[]) => void, val: string) =>
    set(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);

  const handleStart = () => {
    const occasion = selOccasions[0] ?? 'Casual';
    const recs = generateRecommendations(clothingItems, occasion);
    setQueue(recs);
    setCurrentIdx(0);
    setLiked([]);
    setPhase('swiping');
  };

  const currentOutfit = queue[currentIdx];
  const hasEnoughItems = clothingItems.length >= 2;

  // ── Filter phase ──────────────────────────────────────────────
  if (phase === 'filter') return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <LinearGradient colors={['#fde8ed', '#e8f6fb']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.header}>
          <View style={{ width: 40 }} />
          <View style={s.headerTitleWrap}>
            <Text style={s.headerTitle}>Outfit Recs</Text>
            <Text style={s.headerSub}>Styled just for you ✨</Text>
          </View>
          <View style={{ width: 40 }} />
        </LinearGradient>

        <ScrollView contentContainerStyle={s.filterScroll} showsVerticalScrollIndicator={false}>
          <View style={s.filterHero}>
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.filterIcon}>
              <Sliders size={28} color="white" />
            </LinearGradient>
            <Text style={s.filterTitle}>Personalise Your Feed</Text>
            <Text style={s.filterSub}>We'll mix 3 outfits from your wardrobe{'\n'}and show them on your photo</Text>
          </View>

          {/* Body photo status */}
          {!photoLoading && (
            <TouchableOpacity
              onPress={() => onNavigate('wardrobe')}
              style={[s.photoBanner, bodyPhoto ? s.photoBannerOk : s.photoBannerMissing]}
              activeOpacity={0.8}
            >
              <Text style={s.photoBannerEmoji}>{bodyPhoto ? '✅' : '📸'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.photoBannerTitle}>{bodyPhoto ? 'Your photo is ready' : 'No photo yet'}</Text>
                <Text style={s.photoBannerSub}>
                  {bodyPhoto ? 'Outfits will be shown on you!' : 'Tap to upload in Mix & Match first'}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Wardrobe items status */}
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
                {hasEnoughItems ? 'We\'ll mix outfits from your clothes' : 'Add at least 2 items to get recommendations'}
              </Text>
            </View>
          </TouchableOpacity>

          <Text style={s.filterSectionLabel}>Occasion</Text>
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

          <Text style={[s.filterSectionLabel, { marginTop: 20 }]}>Season</Text>
          <View style={s.chipRow}>
            {SEASONS.map(ss => {
              const active = selSeasons.includes(ss);
              return (
                <TouchableOpacity key={ss} onPress={() => toggle(selSeasons, setSelSeasons, ss)} activeOpacity={0.8}>
                  {active
                    ? <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.chip}><Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{ss}</Text></LinearGradient>
                    : <View style={s.chip}><Text style={s.chipTxt}>{ss}</Text></View>}
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity onPress={handleStart} disabled={!hasEnoughItems} activeOpacity={0.85} style={{ marginTop: 36 }}>
            <LinearGradient
              colors={hasEnoughItems ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={s.startBtn}
            >
              <Sparkles size={20} color={hasEnoughItems ? 'white' : '#9ca3af'} />
              <Text style={[s.startBtnTxt, !hasEnoughItems && { color: '#9ca3af' }]}>
                {hasEnoughItems ? 'Get 3 Suggestions' : 'Add clothes first'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>

        <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />
      </SafeAreaView>
    </View>
  );

  // ── Finished phase ────────────────────────────────────────────
  if (phase === 'finished') return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <LinearGradient colors={['#fde8ed', '#e8f6fb']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.header}>
          <View style={{ width: 40 }} />
          <View style={s.headerTitleWrap}>
            <Text style={s.headerTitle}>Outfit Recs</Text>
            <Text style={s.headerSub}>Styled just for you ✨</Text>
          </View>
          <View style={{ width: 40 }} />
        </LinearGradient>

        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 80 }} showsVerticalScrollIndicator={false}>
          <View style={{ alignItems: 'center', marginBottom: 24 }}>
            <Text style={s.finishedEmoji}>✨</Text>
            <Text style={s.finishedTitle}>That's all 3 looks!</Text>
            <Text style={s.finishedSub}>
              {liked.length === 0
                ? 'Not feeling any of them? Try again for fresh combos.'
                : `You loved ${liked.length} outfit${liked.length !== 1 ? 's' : ''}`}
            </Text>
          </View>

          {liked.length > 0 && (
            <View style={s.likedList}>
              {liked.map(o => (
                <View key={o.id} style={s.likedRow}>
                  {/* Mini outfit strip */}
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

          <TouchableOpacity
            onPress={() => { setCurrentIdx(0); setLiked([]); setPhase('filter'); }}
            activeOpacity={0.85}
            style={{ marginTop: 24 }}
          >
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.startBtn}>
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
              {calOutfit && <Text style={s.sheetSub}>"{calOutfit.name}" — open calendar to pick a date</Text>}
              <TouchableOpacity
                onPress={() => { setShowCalModal(false); onNavigate('calendar', calOutfit); }}
                activeOpacity={0.85} style={{ marginTop: 20 }}
              >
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

  // ── Swiping phase ─────────────────────────────────────────────
  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>

        <LinearGradient colors={['#fde8ed', '#e8f6fb']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.header}>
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

        {/* Dot progress — 3 dots */}
        <View style={s.dotRow}>
          {queue.map((_, i) => (
            <View key={i} style={[s.dot, i === currentIdx && s.dotActive, i < currentIdx && s.dotDone]} />
          ))}
        </View>

        {/* Swipe card */}
        <View style={s.cardArea}>
          <Animated.View
            style={[s.card, { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] }]}
            {...panResponder.panHandlers}
          >
            {/* LOVE / SKIP stamps */}
            <Animated.View style={[s.stamp, s.likeStamp, { opacity: likeOpacity }]}>
              <Text style={s.stampTxt}>LOVE IT</Text>
            </Animated.View>
            <Animated.View style={[s.stamp, s.nopeStamp, { opacity: nopeOpacity }]}>
              <Text style={s.stampTxt}>SKIP</Text>
            </Animated.View>

            {/* Body photo with clothes overlaid */}
            {photoLoading
              ? <View style={{ height: PHOTO_H, alignItems: 'center', justifyContent: 'center' }}>
                  <ActivityIndicator color="#f8c0c8" size="large" />
                </View>
              : <OutfitCard outfit={currentOutfit} bodyPhoto={bodyPhoto} />
            }

            {/* Outfit info overlay at bottom */}
            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.75)']}
              style={s.cardInfoGrad}
              pointerEvents="none"
            >
              <View style={s.catBadge}>
                <Text style={s.catBadgeTxt}>{currentOutfit.occasion}</Text>
              </View>
              <Text style={s.cardName}>{currentOutfit.name}</Text>
              {/* Piece names */}
              <Text style={s.cardPieces} numberOfLines={2}>
                {currentOutfit.pieces.map(p => p.name).join(' · ')}
              </Text>
            </LinearGradient>
          </Animated.View>
        </View>

        {/* Swipe hint on first card */}
        {currentIdx === 0 && (
          <Text style={s.swipeHint}>← Swipe to skip  ·  Swipe to love →</Text>
        )}

        {/* Action buttons */}
        <View style={s.swipeBtns}>
          <TouchableOpacity onPress={() => doSwipe('left')} style={s.nopeBtn} activeOpacity={0.8}>
            <XIcon size={28} color="#f87171" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => { setCalOutfit(currentOutfit); setShowCalModal(true); }}
            style={s.calBtn}
            activeOpacity={0.8}
          >
            <Calendar size={20} color="#a8d8ea" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => doSwipe('right')} style={s.likeBtn} activeOpacity={0.8}>
            <Heart size={28} color="#f8c0c8" fill="#f8c0c8" />
          </TouchableOpacity>
        </View>

        <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />

        {/* Calendar modal */}
        <Modal visible={showCalModal} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowCalModal(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <Text style={s.sheetTitle}>Schedule Outfit</Text>
              {calOutfit && <Text style={s.sheetSub}>"{calOutfit.name}" — open calendar to pick a date</Text>}
              <TouchableOpacity
                onPress={() => { setShowCalModal(false); onNavigate('calendar', calOutfit); }}
                activeOpacity={0.85} style={{ marginTop: 20 }}
              >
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
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.18, shadowRadius: 6, elevation: 4,
  },
  headerTitleWrap: { alignItems: 'center', gap: 1 },
  headerTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c2d3a' },
  headerSub: { fontSize: 11, fontFamily: 'PlusJakartaSans_500Medium', color: '#c26b7a' },
  iconBtn: { padding: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.6)' },

  // Dot progress
  dotRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#e5e7eb' },
  dotActive: { backgroundColor: '#f8c0c8', width: 24, borderRadius: 4 },
  dotDone: { backgroundColor: '#10B981' },

  // Card
  cardArea: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  card: {
    width: '100%', borderRadius: 24, overflow: 'hidden', backgroundColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.15, shadowRadius: 24, elevation: 12,
  },
  cardInfoGrad: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: 20, paddingBottom: 18, paddingTop: 48, gap: 5,
  },
  stamp: {
    position: 'absolute', top: 28, paddingHorizontal: 18, paddingVertical: 7,
    borderRadius: 8, borderWidth: 3.5, zIndex: 10,
  },
  likeStamp: { right: 20, borderColor: '#4ade80', transform: [{ rotate: '15deg' }] },
  nopeStamp: { left: 20,  borderColor: '#f87171', transform: [{ rotate: '-15deg' }] },
  stampTxt:  { fontSize: 26, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  catBadge: {
    backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 100, alignSelf: 'flex-start',
  },
  catBadgeTxt: { fontSize: 11, fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white' },
  cardName:   { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  cardPieces: { fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: 'rgba(255,255,255,0.8)' },

  // Swipe hint
  swipeHint: {
    textAlign: 'center', fontSize: 12,
    fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginBottom: 4,
  },

  // Swipe buttons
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

  // Photo status banners
  photoBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1.5,
  },
  photoBannerOk:      { backgroundColor: '#f0fdf4', borderColor: '#86efac' },
  photoBannerMissing: { backgroundColor: '#fff5f8', borderColor: '#f8c0c8' },
  photoBannerEmoji:   { fontSize: 28 },
  photoBannerTitle:   { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  photoBannerSub:     { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginTop: 2 },

  // Filter screen
  filterScroll: { padding: 24, paddingBottom: 80 },
  filterHero: { alignItems: 'center', paddingBottom: 24, gap: 12 },
  filterIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  filterTitle: { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a' },
  filterSub: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', textAlign: 'center' },
  filterSectionLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100, backgroundColor: '#f3f4f6' },
  chipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  startBtn: {
    height: 56, borderRadius: 100, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6,
  },
  startBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },

  // Finished screen
  finishedEmoji: { fontSize: 64, marginBottom: 16 },
  finishedTitle: { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a', marginBottom: 8 },
  finishedSub: { fontSize: 15, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', marginBottom: 8 },
  likedList: { width: '100%', gap: 10 },
  likedRow: {
    backgroundColor: 'white', borderRadius: 16, padding: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
    gap: 10,
  },
  likedPiecesScroll: { flexGrow: 0 },
  likedPieceImg: { width: 52, height: 52, borderRadius: 10, marginRight: 6 },
  likedInfo: { gap: 2 },
  likedName: { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: '#374151' },
  likedOccasion: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af' },

  // Modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 6 },
  sheetSub: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
});

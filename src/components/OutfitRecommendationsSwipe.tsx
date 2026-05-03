import { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Animated, PanResponder, Dimensions, SafeAreaView, Modal,
  Pressable, Image, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, X as XIcon, Sparkles, Sliders, Calendar, ChevronLeft } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import { getBodyPhoto } from '../services/storage';

const { width } = Dimensions.get('window');
const SWIPE_THRESHOLD = width * 0.3;

interface OutfitRecommendationsSwipeProps {
  onNavigate: (page: string, data?: any) => void;
}

// ── Garment images (same pool as WardrobePage) ─────────────────
interface GarmentSlot {
  top?:    string;   // image URI
  bottom?: string;
  full?:   string;   // dress – covers top+bottom zone
  shoes?:  string;
  bag?:    string;
  acc?:    string;
}

interface Outfit {
  id: number;
  name: string;
  description: string;
  category: string;
  slots: GarmentSlot;
}

const OUTFITS: Outfit[] = [
  {
    id: 1, name: 'Cool & Casual', category: 'Casual',
    description: 'White Linen Blouse · Blue Denim Jeans · White Sneakers',
    slots: {
      top:    'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=400',
      bottom: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400',
      shoes:  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400',
    },
  },
  {
    id: 2, name: 'Party Ready', category: 'Party',
    description: 'Floral Crop Top · Flowy Mini Skirt · Strappy Heels · Pink Mini Bag',
    slots: {
      top:    'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=400',
      bottom: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=400',
      shoes:  'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400',
      bag:    'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400',
    },
  },
  {
    id: 3, name: 'Office Chic', category: 'Formal',
    description: 'Classic Blazer · Wide-Leg Trousers · Loafers · Leather Tote',
    slots: {
      top:    'https://images.unsplash.com/photo-1591085686350-798c0f9faa7f?w=400',
      bottom: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=400',
      shoes:  'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=400',
      bag:    'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400',
    },
  },
  {
    id: 4, name: 'Street Style', category: 'Casual',
    description: 'Striped Shirt · Cargo Pants · White Sneakers · Crossbody Bag',
    slots: {
      top:    'https://images.unsplash.com/photo-1603252109303-2751441dd157?w=400',
      bottom: 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=400',
      shoes:  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400',
      bag:    'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=400',
    },
  },
  {
    id: 5, name: 'Summer Vibes', category: 'Casual',
    description: 'Floral Sundress · Sandals · Pearl Necklace',
    slots: {
      full:  'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=400',
      shoes: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400',
      acc:   'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=400',
    },
  },
  {
    id: 6, name: 'Cozy Layers', category: 'Casual',
    description: 'Cozy Knit Sweater · Pleated Midi Skirt · Ankle Boots',
    slots: {
      top:    'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=400',
      bottom: 'https://images.unsplash.com/photo-1577900232427-18219b9166a0?w=400',
      shoes:  'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?w=400',
    },
  },
  {
    id: 7, name: 'Date Night', category: 'Party',
    description: 'Little Black Dress · Strappy Heels · Crossbody Bag · Silk Scarf',
    slots: {
      full:  'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400',
      shoes: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400',
      bag:   'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=400',
      acc:   'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=400',
    },
  },
  {
    id: 8, name: 'Smart Casual', category: 'Formal',
    description: 'White Linen Blouse · Wide-Leg Trousers · Loafers · Leather Tote',
    slots: {
      top:    'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=400',
      bottom: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=400',
      shoes:  'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=400',
      bag:    'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400',
    },
  },
  {
    id: 9, name: 'Bohemian Dream', category: 'Casual',
    description: 'Wrap Maxi Dress · Sandals · Silk Scarf',
    slots: {
      full:  'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=400',
      shoes: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400',
      acc:   'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=400',
    },
  },
  {
    id: 10, name: 'Power Look', category: 'Formal',
    description: 'Leather Jacket · Blue Denim Jeans · Ankle Boots · Sunglasses',
    slots: {
      top:    'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400',
      bottom: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400',
      shoes:  'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?w=400',
      acc:    'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=400',
    },
  },
];

const OCCASIONS = ['Casual', 'Formal', 'Party', 'Date Night', 'Workout'];
const SEASONS   = ['Spring', 'Summer', 'Autumn', 'Winter'];

// ── Overlay heights as % of photo height ─────────────────────────
// Must match WardrobePage so the clothes land in the same positions
const PHOTO_H = Dimensions.get('window').height * 0.42;

// ── Outfit card with body-photo overlay ───────────────────────────
function OutfitCard({ outfit, bodyPhoto }: { outfit: Outfit; bodyPhoto: string | null }) {
  const { slots } = outfit;
  const topImg    = slots.full ?? slots.top;
  const bottomImg = slots.full ? null : slots.bottom;

  if (!bodyPhoto) {
    // No photo uploaded yet — show a styled placeholder
    return (
      <View style={card.noPhoto}>
        <Text style={card.noPhotoEmoji}>👗</Text>
        <Text style={card.noPhotoTitle}>{outfit.name}</Text>
        <Text style={card.noPhotoSub}>{outfit.description}</Text>
        <Text style={card.noPhotoHint}>Upload a photo in Mix & Match{'\n'}to see outfits on you!</Text>
      </View>
    );
  }

  return (
    <View style={card.root}>
      {/* Body photo base */}
      <Image source={{ uri: bodyPhoto }} style={card.body} resizeMode="contain" />

      {/* Clothing overlays — same zones as WardrobePage */}
      {topImg && (
        <View style={card.overlayTop} pointerEvents="none">
          <Image source={{ uri: topImg }} style={card.overlayImg} resizeMode="contain" />
        </View>
      )}
      {bottomImg && (
        <View style={card.overlayBottom} pointerEvents="none">
          <Image source={{ uri: bottomImg }} style={card.overlayImg} resizeMode="contain" />
        </View>
      )}
      {slots.shoes && (
        <View style={card.overlayShoes} pointerEvents="none">
          <Image source={{ uri: slots.shoes }} style={card.overlayImg} resizeMode="contain" />
        </View>
      )}
      {slots.bag && (
        <View style={card.overlayBag} pointerEvents="none">
          <Image source={{ uri: slots.bag }} style={card.overlayImg} resizeMode="contain" />
        </View>
      )}
      {slots.acc && (
        <View style={card.overlayAcc} pointerEvents="none">
          <Image source={{ uri: slots.acc }} style={card.overlayImg} resizeMode="contain" />
        </View>
      )}
    </View>
  );
}

const card = StyleSheet.create({
  root: { width: '100%', height: PHOTO_H, position: 'relative', backgroundColor: '#f3f4f6' },
  body: { width: '100%', height: '100%' },

  // Same zones as WardrobePage overlays
  overlayTop: {
    position: 'absolute', top: '8%', left: '10%', right: '10%', height: '40%',
    alignItems: 'center', justifyContent: 'center',
  },
  overlayBottom: {
    position: 'absolute', top: '46%', left: '12%', right: '12%', height: '34%',
    alignItems: 'center', justifyContent: 'center',
  },
  overlayShoes: {
    position: 'absolute', bottom: '2%', left: '18%', right: '18%', height: '16%',
    alignItems: 'center', justifyContent: 'center',
  },
  overlayBag: { position: 'absolute', top: '28%', right: '1%', width: '24%', height: '24%' },
  overlayAcc: { position: 'absolute', top: '6%',  left: '2%',  width: '22%', height: '18%' },
  overlayImg: { width: '100%', height: '100%', opacity: 1 },

  // No-photo state
  noPhoto: {
    width: '100%', height: PHOTO_H, backgroundColor: '#fde8ed',
    alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24,
  },
  noPhotoEmoji: { fontSize: 64 },
  noPhotoTitle: { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a' },
  noPhotoSub:   { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', textAlign: 'center' },
  noPhotoHint:  {
    fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium', color: '#f8c0c8',
    textAlign: 'center', marginTop: 8,
    backgroundColor: 'rgba(248,192,200,0.12)', paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 100,
  },
});

// ── Main component ─────────────────────────────────────────────
export function OutfitRecommendationsSwipe({ onNavigate }: OutfitRecommendationsSwipeProps) {
  const [phase, setPhase]       = useState<'filter' | 'swiping' | 'finished'>('filter');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [liked, setLiked]       = useState<Outfit[]>([]);
  const [selOccasions, setSelOccasions] = useState<string[]>([]);
  const [selSeasons, setSelSeasons]     = useState<string[]>([]);
  const [queue, setQueue]       = useState<Outfit[]>([]);
  const [showCalModal, setShowCalModal] = useState(false);
  const [calOutfit, setCalOutfit]       = useState<Outfit | null>(null);
  const [bodyPhoto, setBodyPhoto]       = useState<string | null>(null);
  const [photoLoading, setPhotoLoading] = useState(true);

  // Load body photo from shared storage (same as WardrobePage)
  useEffect(() => {
    getBodyPhoto().then(uri => {
      setBodyPhoto(uri);
      setPhotoLoading(false);
    });
  }, []);

  const pan = useRef(new Animated.ValueXY()).current;
  const rotate = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: ['-12deg', '0deg', '12deg'],
    extrapolate: 'clamp',
  });
  const likeOpacity = pan.x.interpolate({ inputRange: [0, SWIPE_THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeOpacity = pan.x.interpolate({ inputRange: [-SWIPE_THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, g) => {
      if (g.dx > SWIPE_THRESHOLD) doSwipe('right');
      else if (g.dx < -SWIPE_THRESHOLD) doSwipe('left');
      else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
    },
  })).current;

  const doSwipe = (dir: 'left' | 'right') => {
    const toX = dir === 'right' ? width + 100 : -width - 100;
    if (dir === 'right') setLiked(p => [...p, queue[currentIdx]]);
    Animated.timing(pan, { toValue: { x: toX, y: 0 }, duration: 260, useNativeDriver: false }).start(() => {
      pan.setValue({ x: 0, y: 0 });
      const next = currentIdx + 1;
      if (next >= queue.length) setPhase('finished');
      else setCurrentIdx(next);
    });
  };

  const toggle = (arr: string[], set: (v: string[]) => void, val: string) =>
    set(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);

  const handleStart = () => {
    let filtered = [...OUTFITS];
    if (selOccasions.length > 0) {
      filtered = filtered.filter(o =>
        selOccasions.some(occ => o.category.toLowerCase().includes(occ.toLowerCase()))
      );
    }
    const shuffled = [...filtered].sort(() => Math.random() - 0.5);
    const picked = shuffled.length >= 5 ? shuffled.slice(0, 5) : shuffled;
    setQueue(picked);
    setCurrentIdx(0);
    setLiked([]);
    setPhase('swiping');
  };

  const currentOutfit = queue[currentIdx];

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
          {/* Hero */}
          <View style={s.filterHero}>
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.filterIcon}>
              <Sliders size={28} color="white" />
            </LinearGradient>
            <Text style={s.filterTitle}>Personalise Your Feed</Text>
            <Text style={s.filterSub}>Tell us what you're dressing for today</Text>
          </View>

          {/* Body-photo status notice */}
          {!photoLoading && (
            <TouchableOpacity
              onPress={() => onNavigate('wardrobe')}
              style={[s.photoBanner, bodyPhoto ? s.photoBannerOk : s.photoBannerMissing]}
              activeOpacity={0.8}
            >
              <Text style={s.photoBannerEmoji}>{bodyPhoto ? '✅' : '📸'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.photoBannerTitle}>
                  {bodyPhoto ? 'Your photo is ready' : 'No photo yet'}
                </Text>
                <Text style={s.photoBannerSub}>
                  {bodyPhoto
                    ? 'Outfits will be shown on you!'
                    : 'Tap to upload in Mix & Match first'}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          <Text style={s.filterSectionLabel}>Occasion</Text>
          <View style={s.chipRow}>
            {OCCASIONS.map(o => {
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

          <TouchableOpacity onPress={handleStart} activeOpacity={0.85} style={{ marginTop: 36 }}>
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.startBtn}>
              <Sparkles size={20} color="white" />
              <Text style={s.startBtnTxt}>Start Swiping</Text>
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
        <View style={s.finishedBody}>
          <Text style={s.finishedEmoji}>✨</Text>
          <Text style={s.finishedTitle}>You've seen all outfits!</Text>
          <Text style={s.finishedSub}>You liked {liked.length} outfit{liked.length !== 1 ? 's' : ''}</Text>

          {liked.length > 0 && (
            <View style={s.likedList}>
              {liked.map(o => (
                <View key={o.id} style={s.likedRow}>
                  {/* Tiny thumbnail of the outfit on the body */}
                  <View style={s.likedThumb}>
                    {bodyPhoto
                      ? <Image source={{ uri: bodyPhoto }} style={s.likedThumbImg} resizeMode="cover" />
                      : <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={s.likedThumbGrad} />
                    }
                  </View>
                  <Text style={s.likedName}>{o.name}</Text>
                  <TouchableOpacity onPress={() => { setCalOutfit(o); setShowCalModal(true); }}>
                    <Calendar size={18} color="#a8d8ea" />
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
              <Text style={s.startBtnTxt}>Start Again</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
        <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />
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
            <Text style={s.headerSub}>Styled just for you ✨</Text>
          </View>
          <TouchableOpacity onPress={() => setPhase('filter')} style={s.iconBtn} hitSlop={8}>
            <Sliders size={20} color="#c26b7a" />
          </TouchableOpacity>
        </LinearGradient>

        {/* Progress bar */}
        <View style={s.progressWrap}>
          <View style={s.progressBg}>
            <LinearGradient
              colors={['#f8c0c8', '#a8d8ea']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={[s.progressFill, { width: `${(currentIdx / queue.length) * 100}%` }]}
            />
          </View>
          <Text style={s.progressTxt}>{currentIdx + 1} / {queue.length}</Text>
        </View>

        {/* Swipe card */}
        <View style={s.cardArea}>
          <Animated.View
            style={[s.card, { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] }]}
            {...panResponder.panHandlers}
          >
            {/* LIKE / NOPE stamps */}
            <Animated.View style={[s.stamp, s.likeStamp, { opacity: likeOpacity }]}>
              <Text style={s.stampTxt}>LOVE IT</Text>
            </Animated.View>
            <Animated.View style={[s.stamp, s.nopeStamp, { opacity: nopeOpacity }]}>
              <Text style={s.stampTxt}>SKIP</Text>
            </Animated.View>

            {/* Body photo + clothing overlay */}
            {photoLoading
              ? <View style={[s.cardPhoto, { alignItems: 'center', justifyContent: 'center' }]}>
                  <ActivityIndicator color="#f8c0c8" size="large" />
                </View>
              : <View style={s.cardPhoto}>
                  <OutfitCard outfit={currentOutfit} bodyPhoto={bodyPhoto} />
                </View>
            }

            {/* Outfit info bar at bottom */}
            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.72)']}
              style={s.cardInfoGrad}
              pointerEvents="none"
            >
              <View style={s.catBadge}>
                <Text style={s.catBadgeTxt}>{currentOutfit.category}</Text>
              </View>
              <Text style={s.cardName}>{currentOutfit.name}</Text>
              <Text style={s.cardDesc} numberOfLines={2}>{currentOutfit.description}</Text>
            </LinearGradient>
          </Animated.View>
        </View>

        {/* Swipe buttons */}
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
                activeOpacity={0.85}
                style={{ marginTop: 20 }}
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

  // Photo status banner
  photoBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 16, padding: 14, marginBottom: 20,
    borderWidth: 1.5,
  },
  photoBannerOk:      { backgroundColor: '#f0fdf4', borderColor: '#86efac' },
  photoBannerMissing: { backgroundColor: '#fff5f8', borderColor: '#f8c0c8' },
  photoBannerEmoji:   { fontSize: 28 },
  photoBannerTitle:   { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  photoBannerSub:     { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginTop: 2 },

  // Progress
  progressWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 12 },
  progressBg:   { flex: 1, height: 6, backgroundColor: '#f3f4f6', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  progressTxt:  { fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium', color: '#9ca3af' },

  // Card
  cardArea: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  card: {
    width: '100%', borderRadius: 24, overflow: 'hidden', backgroundColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.15, shadowRadius: 24, elevation: 12,
  },
  cardPhoto: { width: '100%', height: PHOTO_H },
  cardInfoGrad: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: 20, paddingBottom: 18, paddingTop: 40, gap: 6,
  },
  stamp: {
    position: 'absolute', top: 28, paddingHorizontal: 18, paddingVertical: 7,
    borderRadius: 8, borderWidth: 3.5, zIndex: 10,
  },
  likeStamp: { right: 20, borderColor: '#4ade80', transform: [{ rotate: '15deg' }] },
  nopeStamp: { left: 20,  borderColor: '#f87171', transform: [{ rotate: '-15deg' }] },
  stampTxt:  { fontSize: 26, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  catBadge:  { backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100, alignSelf: 'flex-start' },
  catBadgeTxt: { fontSize: 11, fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white' },
  cardName:  { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  cardDesc:  { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: 'rgba(255,255,255,0.85)' },

  // Swipe buttons
  swipeBtns: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, paddingVertical: 16 },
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

  // Filter screen
  filterScroll: { padding: 24, paddingBottom: 60 },
  filterHero:   { alignItems: 'center', paddingBottom: 24, gap: 12 },
  filterIcon:   { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  filterTitle:  { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a' },
  filterSub:    { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', textAlign: 'center' },
  filterSectionLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:    { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100, backgroundColor: '#f3f4f6' },
  chipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  startBtn: {
    height: 56, borderRadius: 100, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6,
  },
  startBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },

  // Finished screen
  finishedBody:  { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  finishedEmoji: { fontSize: 64, marginBottom: 16 },
  finishedTitle: { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a', marginBottom: 8 },
  finishedSub:   { fontSize: 15, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', marginBottom: 20 },
  likedList:     { width: '100%', gap: 10 },
  likedRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: 'white', borderRadius: 14, padding: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  likedThumb:    { width: 44, height: 56, borderRadius: 10, overflow: 'hidden', backgroundColor: '#f3f4f6' },
  likedThumbImg: { width: '100%', height: '100%' },
  likedThumbGrad:{ width: '100%', height: '100%' },
  likedName:     { flex: 1, fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151' },

  // Modal
  overlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet:       { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetTitle:  { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 6 },
  sheetSub:    { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
});

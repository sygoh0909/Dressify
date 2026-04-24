import { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Animated, PanResponder, Dimensions, SafeAreaView, Modal, Pressable,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, X as XIcon, Sparkles, Sliders, Check, Calendar, ChevronLeft } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';

const { width } = Dimensions.get('window');
const SWIPE_THRESHOLD = width * 0.3;

interface OutfitRecommendationsSwipeProps {
  onNavigate: (page: string, data?: any) => void;
}

interface Outfit {
  id: number; name: string; description: string; category: string;
}

const OUTFITS: Outfit[] = [
  { id: 1, name: 'Cool & Casual', description: 'Graphic Tee + Ripped Jeans', category: 'Casual' },
  { id: 2, name: 'Party Ready', description: 'Sequin Top + Mini Skirt', category: 'Party' },
  { id: 3, name: 'Office Chic', description: 'Blazer + White Shirt + Trousers', category: 'Formal' },
  { id: 4, name: 'Street Style', description: 'Hoodie + Cargo Pants + Sneakers', category: 'Casual' },
  { id: 5, name: 'Summer Vibes', description: 'Sundress + Sandals + Sunhat', category: 'Sunny' },
  { id: 6, name: 'Cozy Layers', description: 'Sweater + Jeans + Ankle Boots', category: 'Rainy' },
  { id: 7, name: 'Date Night', description: 'Little Black Dress + Heels', category: 'Party' },
  { id: 8, name: 'Smart Casual', description: 'Button-up + Chinos + Loafers', category: 'Formal' },
  { id: 9, name: 'Bohemian Dream', description: 'Flowy Dress + Sandals', category: 'Casual' },
  { id: 10, name: 'Athletic Chic', description: 'Sports Bra + Leggings + Sneakers', category: 'Workout' },
];

const OCCASIONS = ['Casual', 'Formal', 'Party', 'Date Night', 'Workout'];
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const CAT_COLORS: Record<string, [string, string]> = {
  Casual: ['#a8d8ea', '#c9e8f5'],
  Party: ['#f8c0c8', '#fde8ed'],
  Formal: ['#b4c5e4', '#d0ddf2'],
  Sunny: ['#fbbf24', '#fde68a'],
  Rainy: ['#8b9dc3', '#b4c5e4'],
  Workout: ['#6ee7b7', '#a7f3d0'],
};

export function OutfitRecommendationsSwipe({ onNavigate }: OutfitRecommendationsSwipeProps) {
  const [phase, setPhase] = useState<'filter' | 'swiping' | 'finished'>('filter');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [liked, setLiked] = useState<Outfit[]>([]);
  const [selOccasions, setSelOccasions] = useState<string[]>([]);
  const [selSeasons, setSelSeasons] = useState<string[]>([]);
  const [showCalModal, setShowCalModal] = useState(false);
  const [calOutfit, setCalOutfit] = useState<Outfit | null>(null);

  const pan = useRef(new Animated.ValueXY()).current;
  const rotate = pan.x.interpolate({ inputRange: [-width / 2, 0, width / 2], outputRange: ['-15deg', '0deg', '15deg'], extrapolate: 'clamp' });
  const likeOpacity = pan.x.interpolate({ inputRange: [0, SWIPE_THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeOpacity = pan.x.interpolate({ inputRange: [-SWIPE_THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, g) => {
      if (g.dx > SWIPE_THRESHOLD) handleSwipe('right');
      else if (g.dx < -SWIPE_THRESHOLD) handleSwipe('left');
      else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
    },
  })).current;

  const handleSwipe = (dir: 'left' | 'right') => {
    const toX = dir === 'right' ? width + 100 : -width - 100;
    if (dir === 'right') setLiked(p => [...p, OUTFITS[currentIdx]]);
    Animated.timing(pan, { toValue: { x: toX, y: 0 }, duration: 280, useNativeDriver: false }).start(() => {
      pan.setValue({ x: 0, y: 0 });
      const next = currentIdx + 1;
      if (next >= OUTFITS.length) setPhase('finished');
      else setCurrentIdx(next);
    });
  };

  const toggle = (arr: string[], set: (v: string[]) => void, val: string) =>
    set(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);

  const outfit = OUTFITS[currentIdx];
  const gradColors: [string, string] = CAT_COLORS[outfit?.category] || ['#f8c0c8', '#fde8ed'];

  if (phase === 'filter') return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.header}>
          <View style={{ width: 40 }} />
          <Text style={s.headerTitle}>Outfit Recommendations</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={s.filterScroll} showsVerticalScrollIndicator={false}>
          <View style={s.filterHero}>
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.filterIcon}>
              <Sliders size={28} color="white" />
            </LinearGradient>
            <Text style={s.filterTitle}>Personalise Your Feed</Text>
            <Text style={s.filterSub}>Tell us what you're dressing for today</Text>
          </View>

          <Text style={s.filterSectionLabel}>Occasion</Text>
          <View style={s.chipRow}>
            {OCCASIONS.map(o => {
              const a = selOccasions.includes(o);
              return (
                <TouchableOpacity key={o} onPress={() => toggle(selOccasions, setSelOccasions, o)} activeOpacity={0.8}>
                  {a ? <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.chip}><Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{o}</Text></LinearGradient>
                    : <View style={s.chip}><Text style={s.chipTxt}>{o}</Text></View>}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[s.filterSectionLabel, { marginTop: 20 }]}>Season</Text>
          <View style={s.chipRow}>
            {SEASONS.map(ss => {
              const a = selSeasons.includes(ss);
              return (
                <TouchableOpacity key={ss} onPress={() => toggle(selSeasons, setSelSeasons, ss)} activeOpacity={0.8}>
                  {a ? <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.chip}><Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{ss}</Text></LinearGradient>
                    : <View style={s.chip}><Text style={s.chipTxt}>{ss}</Text></View>}
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity onPress={() => setPhase('swiping')} activeOpacity={0.85} style={{ marginTop: 36 }}>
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

  if (phase === 'finished') return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.header}>
          <View style={{ width: 40 }} />
          <Text style={s.headerTitle}>Outfit Recommendations</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={s.finishedBody}>
          <Text style={s.finishedEmoji}>✨</Text>
          <Text style={s.finishedTitle}>You've seen all outfits!</Text>
          <Text style={s.finishedSub}>You liked {liked.length} outfit{liked.length !== 1 ? 's' : ''}</Text>
          {liked.length > 0 && (
            <View style={s.likedList}>
              {liked.map(o => (
                <View key={o.id} style={s.likedRow}>
                  <LinearGradient colors={CAT_COLORS[o.category] || ['#f8c0c8', '#fde8ed']} style={s.likedDot} />
                  <Text style={s.likedName}>{o.name}</Text>
                  <TouchableOpacity onPress={() => { setCalOutfit(o); setShowCalModal(true); }}>
                    <Calendar size={18} color="#a8d8ea" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
          <TouchableOpacity onPress={() => { setCurrentIdx(0); setLiked([]); setPhase('filter'); }} activeOpacity={0.85} style={{ marginTop: 24 }}>
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.startBtn}>
              <Text style={s.startBtnTxt}>Start Again</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
        <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />
      </SafeAreaView>
    </View>
  );

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => setPhase('filter')} style={s.iconBtn} hitSlop={8}>
            <ChevronLeft size={22} color="#374151" />
          </TouchableOpacity>
          <Text style={s.headerTitle}>Outfit Recommendations</Text>
          <TouchableOpacity onPress={() => setPhase('filter')} style={s.iconBtn} hitSlop={8}>
            <Sliders size={20} color="#374151" />
          </TouchableOpacity>
        </View>

        {/* Progress */}
        <View style={s.progressWrap}>
          <View style={s.progressBg}>
            <LinearGradient
              colors={['#f8c0c8', '#a8d8ea']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={[s.progressFill, { width: `${((currentIdx) / OUTFITS.length) * 100}%` }]}
            />
          </View>
          <Text style={s.progressTxt}>{currentIdx + 1} / {OUTFITS.length}</Text>
        </View>

        {/* Card */}
        <View style={s.cardArea}>
          <Animated.View
            style={[s.card, { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] }]}
            {...panResponder.panHandlers}
          >
            {/* Gradient card background */}
            <LinearGradient colors={gradColors} style={s.cardGradient}>
              {/* LIKE / NOPE stamps */}
              <Animated.View style={[s.stamp, s.likeStamp, { opacity: likeOpacity }]}>
                <Text style={s.stampTxt}>LIKE</Text>
              </Animated.View>
              <Animated.View style={[s.stamp, s.nopeStamp, { opacity: nopeOpacity }]}>
                <Text style={s.stampTxt}>NOPE</Text>
              </Animated.View>

              <View style={s.cardEmoji}>
                <Text style={{ fontSize: 72 }}>
                  {outfit.category === 'Casual' ? '👗' : outfit.category === 'Party' ? '✨' : outfit.category === 'Formal' ? '👔' : outfit.category === 'Workout' ? '💪' : '☀️'}
                </Text>
              </View>

              <View style={s.cardInfo}>
                <View style={s.catBadge}>
                  <Text style={s.catBadgeTxt}>{outfit.category}</Text>
                </View>
                <Text style={s.cardName}>{outfit.name}</Text>
                <Text style={s.cardDesc}>{outfit.description}</Text>
              </View>
            </LinearGradient>
          </Animated.View>
        </View>

        {/* Swipe buttons */}
        <View style={s.swipeBtns}>
          <TouchableOpacity onPress={() => handleSwipe('left')} style={s.nopeBtn} activeOpacity={0.8}>
            <XIcon size={28} color="#f87171" />
          </TouchableOpacity>

          <TouchableOpacity onPress={() => { setCalOutfit(outfit); setShowCalModal(true); }} style={s.calBtn} activeOpacity={0.8}>
            <Calendar size={20} color="#a8d8ea" />
          </TouchableOpacity>

          <TouchableOpacity onPress={() => handleSwipe('right')} style={s.likeBtn} activeOpacity={0.8}>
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
              {calOutfit && <Text style={s.sheetSub}>"{calOutfit.name}" — tap a date in the calendar</Text>}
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

const s = StyleSheet.create({
  root: { flex: 1 },
  header: { backgroundColor: 'white', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2 },
  headerTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  iconBtn: { padding: 8, borderRadius: 10, backgroundColor: '#f3f4f6' },
  progressWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 14 },
  progressBg: { flex: 1, height: 6, backgroundColor: '#f3f4f6', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  progressTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium', color: '#9ca3af' },
  cardArea: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  card: { width: '100%', aspectRatio: 0.72, borderRadius: 28, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.15, shadowRadius: 24, elevation: 12 },
  cardGradient: { flex: 1, padding: 24, justifyContent: 'space-between' },
  stamp: { position: 'absolute', top: 30, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 8, borderWidth: 4, zIndex: 10 },
  likeStamp: { right: 24, borderColor: '#4ade80', transform: [{ rotate: '15deg' }] },
  nopeStamp: { left: 24, borderColor: '#f87171', transform: [{ rotate: '-15deg' }] },
  stampTxt: { fontSize: 32, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  cardEmoji: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cardInfo: { gap: 8 },
  catBadge: { backgroundColor: 'rgba(255,255,255,0.35)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 100, alignSelf: 'flex-start' },
  catBadgeTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white' },
  cardName: { fontSize: 28, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  cardDesc: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: 'rgba(255,255,255,0.85)' },
  swipeBtns: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, paddingVertical: 20 },
  nopeBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', shadowColor: '#f87171', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 5 },
  likeBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
  calBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 3 },
  // Filter / Finished
  filterScroll: { padding: 24, gap: 0 },
  filterHero: { alignItems: 'center', paddingBottom: 28, gap: 12 },
  filterIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  filterTitle: { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a' },
  filterSub: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', textAlign: 'center' },
  filterSectionLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100, backgroundColor: '#f3f4f6' },
  chipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  startBtn: { height: 56, borderRadius: 100, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6 },
  startBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
  finishedBody: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  finishedEmoji: { fontSize: 64, marginBottom: 16 },
  finishedTitle: { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a', marginBottom: 8 },
  finishedSub: { fontSize: 15, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', marginBottom: 20 },
  likedList: { width: '100%', gap: 10 },
  likedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'white', borderRadius: 12, padding: 14, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  likedDot: { width: 12, height: 12, borderRadius: 6 },
  likedName: { flex: 1, fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 6 },
  sheetSub: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
});

// src/components/WardrobePage.tsx
// Mix & Match — drag-and-drop canvas with bg-removed garments + smart suggestions
import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Modal, Pressable, useWindowDimensions,
  TextInput, ActivityIndicator, PanResponder, Animated, Platform, StatusBar,
} from 'react-native';
import { crossAlert } from '../services/alert';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Save, X, Calendar, Check, Sparkles, Shirt, Zap, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import { saveOutfit, removeBgFromUrl } from '../services/api';
import type { SavedOutfit } from '../services/api';
import type { ClothingItem } from '../../App';


const MONTH_LONG = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_LABELS = ['Su','Mo','Tu','We','Th','Fr','Sa'];
const _today     = new Date();
const todayKey   = `${_today.getFullYear()}-${String(_today.getMonth()+1).padStart(2,'0')}-${String(_today.getDate()).padStart(2,'0')}`;

function ScheduleDatePicker({ visible, onClose, onConfirm }: {
  visible: boolean; onClose: () => void; onConfirm: (dateKey: string) => void;
}) {
  const [current, setCurrent] = useState(new Date(_today.getFullYear(), _today.getMonth(), 1));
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
      <Pressable style={sdp.overlay} onPress={onClose}>
        <Pressable style={sdp.sheet} onPress={() => {}}>
          <View style={sdp.handle} />
          <Text style={sdp.title}>Pick a Date</Text>
          <Text style={sdp.sub}>Choose when to wear this outfit</Text>
          <View style={sdp.monthRow}>
            <TouchableOpacity onPress={() => setCurrent(new Date(year, month - 1, 1))} style={sdp.navBtn} hitSlop={8}>
              <ChevronLeft size={20} color="#374151" />
            </TouchableOpacity>
            <Text style={sdp.monthTxt}>{MONTH_LONG[month]} {year}</Text>
            <TouchableOpacity onPress={() => setCurrent(new Date(year, month + 1, 1))} style={sdp.navBtn} hitSlop={8}>
              <ChevronRight size={20} color="#374151" />
            </TouchableOpacity>
          </View>
          <View style={sdp.dayRow}>
            {DAY_LABELS.map(d => <Text key={d} style={sdp.dayLabel}>{d}</Text>)}
          </View>
          <View style={sdp.grid}>
            {cells.map((day, i) => {
              if (!day) return <View key={`e-${i}`} style={sdp.cell} />;
              const key = dk(day);
              const isSel = key === selected;
              const isToday = key === todayKey;
              const isPast = key < todayKey;
              return (
                <TouchableOpacity key={key} style={sdp.cell} onPress={() => setSelected(key)} activeOpacity={0.75}>
                  {isSel ? (
                    <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={sdp.circle}>
                      <Text style={sdp.dayNumSel}>{day}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={[sdp.circle, isToday && sdp.circleToday]}>
                      <Text style={[sdp.dayNum, isToday && sdp.dayNumToday]}>{day}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity onPress={() => { if (selected) { onConfirm(selected); onClose(); } }} disabled={!selected} activeOpacity={0.85} style={{ marginTop: 16 }}>
            <LinearGradient
              colors={selected ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={sdp.confirmBtn}
            >
              <Calendar size={18} color={selected ? 'white' : '#9ca3af'} />
              <Text style={[sdp.confirmTxt, !selected && { color: '#9ca3af' }]}>
                {selected
                  ? `Schedule for ${MONTH_LONG[new Date(selected+'T00:00:00').getMonth()]} ${new Date(selected+'T00:00:00').getDate()}`
                  : 'Select a date first'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const sdp = StyleSheet.create({
  overlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet:       { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  handle:      { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  title:       { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 4 },
  sub:         { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginBottom: 16 },
  monthRow:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  navBtn:      { padding: 8, borderRadius: 10, backgroundColor: '#f3f4f6' },
  monthTxt:    { fontSize: 16, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  dayRow:      { flexDirection: 'row', marginBottom: 6 },
  dayLabel:    { flex: 1, textAlign: 'center', fontSize: 11, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#9ca3af' },
  grid:        { flexDirection: 'row', flexWrap: 'wrap' },
  cell:        { width: '14.28%', alignItems: 'center', paddingVertical: 3 },
  circle:      { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  circleToday: { borderWidth: 2, borderColor: '#f8c0c8' },
  circlePast:  { opacity: 0.3 },
  dayNum:      { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#374151' },
  dayNumSel:   { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  dayNumToday: { fontFamily: 'PlusJakartaSans_700Bold', color: '#f8c0c8' },
  dayNumPast:  { color: '#9ca3af' },
  confirmBtn:  { height: 52, borderRadius: 100, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  confirmTxt:  { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
});

const CANVAS_H = 340;

const CATS = ['Tops', 'Bottoms', 'Dresses', 'Jumpsuits', 'Outerwear'] as const;
type Cat = typeof CATS[number];

type SlotKey = 'top' | 'bottom' | 'full' | 'outerwear';
const CAT_SLOT: Record<string, SlotKey> = {
  Tops: 'top', Bottoms: 'bottom', Dresses: 'full', Jumpsuits: 'full',
  Outerwear: 'outerwear',
};

// Default positions for each slot (centre x%, centre y% of canvas)
const SLOT_DEFAULTS: Record<SlotKey, { cx: number; cy: number; size: number }> = {
  full:      { cx: 0.50, cy: 0.50, size: 200 },
  top:       { cx: 0.30, cy: 0.28, size: 140 },
  outerwear: { cx: 0.30, cy: 0.28, size: 150 },
  bottom:    { cx: 0.65, cy: 0.62, size: 140 },
};

// Suggestion logic: given current slots, what to suggest next
const SUGGESTIONS: Record<string, { cat: Cat; label: string }[]> = {
  top:       [{ cat: 'Bottoms', label: 'Add bottoms' }, { cat: 'Outerwear', label: 'Layer up' }],
  bottom:    [{ cat: 'Tops', label: 'Add a top' }, { cat: 'Outerwear', label: 'Layer up' }],
  full:      [{ cat: 'Outerwear', label: 'Layer up' }],
  outerwear: [{ cat: 'Bottoms', label: 'Add bottoms' }],
};

interface CanvasItem {
  item: ClothingItem;
  slot: SlotKey;
  bgRemovedUri: string | null; // null = loading, '' = failed (use original)
  x: Animated.Value;
  y: Animated.Value;
  px: number; // current pixel position (centre x)
  py: number;
}

interface WardrobePageProps {
  onNavigate: (page: string, data?: any) => void;
  clothingItems: ClothingItem[];
  persistedItemIds?: string[];
  onCanvasChange?: (ids: string[]) => void;
  bgRemovedCache?: Record<string, string>;
  onBgRemovedCache?: (updater: (prev: Record<string, string>) => Record<string, string>) => void;
  savedOutfits?: SavedOutfit[];
  favOutfits?: SavedOutfit[];
  onSavedOutfitsChange?: (outfits: SavedOutfit[]) => void;
}

// ── Draggable canvas item ──────────────────────────────────────
function DraggableItem({
  ci,
  onRemove,
  onDragStart,
}: {
  ci: CanvasItem;
  onRemove: () => void;
  onDragStart: () => void;
}) {
  const size   = SLOT_DEFAULTS[ci.slot].size;
  const imgUri = ci.bgRemovedUri === null
    ? null  // still loading
    : ci.bgRemovedUri || ci.item.image; // fallback to original if bg removal failed

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        onDragStart();
        (ci.x as any).setOffset((ci.x as any)._value);
        (ci.y as any).setOffset((ci.y as any)._value);
        ci.x.setValue(0);
        ci.y.setValue(0);
      },
      onPanResponderMove: Animated.event(
        [null, { dx: ci.x, dy: ci.y }],
        { useNativeDriver: false },
      ),
      onPanResponderRelease: () => {
        (ci.x as any).flattenOffset();
        (ci.y as any).flattenOffset();
      },
    }),
  ).current;

  return (
    <Animated.View
      style={[
        styles.canvasItem,
        {
          width: size,
          height: size,
          transform: [{ translateX: ci.x }, { translateY: ci.y }],
          left: ci.px - size / 2,
          top:  ci.py - size / 2,
        },
      ]}
      {...panResponder.panHandlers}
    >
      {ci.bgRemovedUri === null ? (
        <View style={styles.canvasItemLoading}>
          <ActivityIndicator size="small" color="#f8c0c8" />
        </View>
      ) : (
        <Image
          source={imgUri!}
          style={{ width: size, height: size }}
          contentFit="contain"
        />
      )}
      <TouchableOpacity style={styles.canvasRemoveBtn} onPress={onRemove} hitSlop={6}>
        <X size={10} color="white" />
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Main component ─────────────────────────────────────────────
export function WardrobePage({ onNavigate, clothingItems, persistedItemIds = [], onCanvasChange, bgRemovedCache = {}, onBgRemovedCache, savedOutfits = [], favOutfits = [], onSavedOutfitsChange }: WardrobePageProps) {
  const { width } = useWindowDimensions();
  const CANVAS_W = width - 32;
  const CARD_W   = (width - 52) / 3;
  const [selectedCat, setSelectedCat] = useState<Cat>('Tops');
  const [canvasItems, setCanvasItems] = useState<CanvasItem[]>([]);
  const [showSave, setShowSave]       = useState(false);
  const [outfitName, setOutfitName]   = useState('');
  const [saving, setSaving]           = useState(false);
  const [saved, setSaved]             = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [topItemId, setTopItemId]     = useState<string | null>(null); // z-order
  const restoredRef = useRef(false);

  // Which slots are currently on canvas
  const activeSlots = new Set(canvasItems.map(ci => ci.slot));

  // Smart suggestions: union of suggestions for all active slots, filtered by what's not already added
  const suggestions: { cat: Cat; label: string }[] = [];
  const seenCats = new Set<Cat>();
  for (const slot of Array.from(activeSlots)) {
    for (const sug of (SUGGESTIONS[slot] ?? [])) {
      const sugSlot = CAT_SLOT[sug.cat];
      if (!activeSlots.has(sugSlot) && !seenCats.has(sug.cat)) {
        seenCats.add(sug.cat);
        suggestions.push(sug);
      }
    }
  }

  const addItem = useCallback(async (item: ClothingItem) => {
    const slot = CAT_SLOT[item.category];
    if (!slot) return;

    const def = SLOT_DEFAULTS[slot];
    const px  = CANVAS_W * def.cx;
    const py  = CANVAS_H * def.cy;

    // Use cached bg-removed URI if available — skip the network call entirely
    const cached = bgRemovedCache[item.id];

    const ci: CanvasItem = {
      item,
      slot,
      bgRemovedUri: cached !== undefined ? cached : null, // null = still loading
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      px,
      py,
    };

    setCanvasItems(prev => {
      const filtered = prev.filter(c => c.slot !== slot);
      return [...filtered, ci];
    });
    setTopItemId(item.id);

    if (cached !== undefined) return; // already have it, nothing to fetch

    // Skip bg removal if image is already a PNG (bg already removed at upload time)
    const isPng = item.image?.toLowerCase().includes('.png');
    if (isPng) {
      onBgRemovedCache?.(prev => ({ ...prev, [item.id]: item.image }));
      setCanvasItems(prev =>
        prev.map(c => c.item.id === item.id && c.slot === slot ? { ...c, bgRemovedUri: item.image } : c),
      );
      return;
    }

    // Fetch bg-removed version in background
    if (item.image?.startsWith('http')) {
      try {
        const uri = await removeBgFromUrl(item.image);
        onBgRemovedCache?.(prev => ({ ...prev, [item.id]: uri }));
        setCanvasItems(prev =>
          prev.map(c => c.item.id === item.id && c.slot === slot ? { ...c, bgRemovedUri: uri } : c),
        );
      } catch {
        onBgRemovedCache?.(prev => ({ ...prev, [item.id]: '' }));
        setCanvasItems(prev =>
          prev.map(c => c.item.id === item.id && c.slot === slot ? { ...c, bgRemovedUri: '' } : c),
        );
      }
    } else {
      onBgRemovedCache?.(prev => ({ ...prev, [item.id]: item.image }));
      setCanvasItems(prev =>
        prev.map(c => c.item.id === item.id && c.slot === slot ? { ...c, bgRemovedUri: item.image } : c),
      );
    }
  }, [bgRemovedCache, onBgRemovedCache]);

  const removeItem = useCallback((slot: SlotKey) => {
    setCanvasItems(prev => prev.filter(ci => ci.slot !== slot));
  }, []);

  // Restore persisted canvas items once clothingItems are loaded
  useEffect(() => {
    if (restoredRef.current || persistedItemIds.length === 0 || clothingItems.length === 0) return;
    restoredRef.current = true;
    persistedItemIds.forEach(id => {
      const item = clothingItems.find(i => i.id === id);
      if (item) addItem(item);
    });
  }, [clothingItems]);

  // Sync canvas item IDs back to parent whenever canvas changes
  useEffect(() => {
    onCanvasChange?.(canvasItems.map(ci => ci.item.id));
  }, [canvasItems]);

  const isOnCanvas = (item: ClothingItem) =>
    canvasItems.some(ci => ci.item.id === item.id);

  const canvasKey = useMemo(
    () => canvasItems.map(ci => ci.item.id).sort().join(','),
    [canvasItems],
  );

  const isDuplicate = useMemo(() => {
    if (!canvasKey) return false;
    const all = [...savedOutfits, ...favOutfits];
    return all.some(o => [...(o.itemIds ?? [])].sort().join(',') === canvasKey);
  }, [canvasKey, savedOutfits, favOutfits]);

  const validateOutfit = (): string | null => {
    const hasTop = activeSlots.has('top');
    const hasBottom = activeSlots.has('bottom');
    const hasFull = activeSlots.has('full');
    if (hasFull && (hasTop || hasBottom)) {
      return 'A dress or jumpsuit is a complete outfit — remove the top/bottom, or remove the dress/jumpsuit and use a top + bottom instead.';
    }
    if (!hasFull && !(hasTop && hasBottom)) {
      if (hasTop && !hasBottom) return 'Add a bottom to complete your outfit, or use a dress/jumpsuit instead.';
      if (hasBottom && !hasTop) return 'Add a top to complete your outfit, or use a dress/jumpsuit instead.';
      return 'Add at least a top + bottom, or a dress/jumpsuit to create an outfit.';
    }
    return null;
  };

  const handleSave = async () => {
    if (!outfitName.trim() || saving) return;
    const err = validateOutfit();
    if (err) { crossAlert('Incomplete outfit', err); return; }
    setSaving(true);
    try {
      const result = await saveOutfit({
        name: outfitName.trim(),
        itemIds: canvasItems.map(ci => ci.item.id),
        occasion: undefined,
      });
      if (onSavedOutfitsChange && result) {
        onSavedOutfitsChange([...savedOutfits, result]);
      }
      setSaved(true);
      setTimeout(() => {
        setSaved(false); setSaving(false);
        setShowSave(false); setOutfitName('');
      }, 1600);
    } catch {
      setSaving(false);
      crossAlert('Save failed', 'Could not save the outfit. Please try again.');
    }
  };

  const garments     = clothingItems.filter(i => i.category === selectedCat);
  const count        = canvasItems.length;

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>

        {/* Header */}
        <View style={styles.header}>
          <View style={{ width: 36, height: 36 }} />
          <Text style={styles.headerTitle}>Mix & Match</Text>
          {count > 0 ? (
            <TouchableOpacity
              onPress={() => {
                setCanvasItems([]);
                onCanvasChange?.([]);
                restoredRef.current = false;
              }}
              style={styles.hBtn}
              hitSlop={8}
            >
              <X size={17} color="#6b7280" />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 36, height: 36 }} />
          )}
        </View>

        <ScrollView showsVerticalScrollIndicator={false} stickyHeaderIndices={[1]}>

          {/* ── Canvas ── */}
          <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
            <View style={[styles.canvas, { height: CANVAS_H, width: CANVAS_W }]}>

              {/* Dot-grid bg */}
              {Array.from({ length: 6 }).map((_, row) =>
                Array.from({ length: 5 }).map((__, col) => (
                  <View
                    key={`${row}-${col}`}
                    style={{
                      position: 'absolute',
                      left: (col + 0.5) * (CANVAS_W / 5),
                      top:  (row + 0.5) * (CANVAS_H / 6),
                      width: 3, height: 3, borderRadius: 2,
                      backgroundColor: '#f0d4d8',
                    }}
                  />
                ))
              )}

              {count === 0 && (
                <View style={styles.canvasEmpty}>
                  <Sparkles size={24} color="#f8c0c8" />
                  <Text style={styles.canvasEmptyTitle}>Build your outfit</Text>
                  <Text style={styles.canvasEmptyTxt}>Tap items below — they appear here{'\n'}with background removed</Text>
                </View>
              )}

              {/* Render items; topItemId gets highest zIndex */}
              {canvasItems.map((ci, i) => (
                <DraggableItem
                  key={`${ci.slot}-${ci.item.id}`}
                  ci={ci}
                  onRemove={() => removeItem(ci.slot)}
                  onDragStart={() => setTopItemId(ci.item.id)}
                />
              ))}
            </View>

            {/* Suggestion pills */}
            {suggestions.length > 0 && (
              <View style={styles.suggestRow}>
                <Zap size={12} color="#f8c0c8" />
                <Text style={styles.suggestLabel}>Try adding:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {suggestions.map(sug => (
                      <TouchableOpacity
                        key={sug.cat}
                        style={styles.suggestPill}
                        onPress={() => setSelectedCat(sug.cat)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.suggestPillTxt}>{sug.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            )}
          </View>

          {/* ── Sticky category tabs ── */}
          <View style={styles.catBar}>
            <ScrollView
              horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catContent} bounces={false}
            >
              {CATS.map(c => {
                const active    = selectedCat === c;
                const hasItem   = canvasItems.some(ci => ci.slot === CAT_SLOT[c]);
                const catCount  = clothingItems.filter(i => i.category === c).length;
                return (
                  <TouchableOpacity
                    key={c} onPress={() => setSelectedCat(c)}
                    style={[styles.catPill, active && styles.catPillActive]}
                    activeOpacity={0.75}
                  >
                    {hasItem && <View style={styles.catDot} />}
                    <Text style={[styles.catPillTxt, active && styles.catPillTxtActive]}>
                      {c}
                    </Text>
                    {catCount > 0 && (
                      <View style={[styles.catCount, active && styles.catCountActive]}>
                        <Text style={[styles.catCountTxt, active && styles.catCountTxtActive]}>{catCount}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* ── Item grid ── */}
          <View style={styles.gridSection}>
            {garments.length === 0 ? (
              <View style={styles.emptyGrid}>
                <Shirt size={36} color="#f8c0c8" />
                <Text style={styles.emptyGridTitle}>No {selectedCat} yet</Text>
                <Text style={styles.emptyGridSub}>Add items to your wardrobe first!</Text>
                <TouchableOpacity onPress={() => onNavigate('home:add')} activeOpacity={0.85}>
                  <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.addBtn}>
                    <Text style={styles.addBtnTxt}>+ Add clothes</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.grid}>
                {garments.map(item => {
                  const onCanvas = isOnCanvas(item);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      onPress={() => onCanvas ? removeItem(CAT_SLOT[item.category]) : addItem(item)}
                      style={[styles.garmentCard, { width: CARD_W }, onCanvas && styles.garmentCardSel]}
                      activeOpacity={0.82}
                    >
                      <View style={styles.garmentImgWrap}>
                        <Image source={item.image} style={styles.garmentImg} contentFit="cover" cachePolicy="memory-disk" />
                        {onCanvas && (
                          <View style={styles.selOverlay}>
                            <View style={styles.selCheck}>
                              <Check size={13} color="white" strokeWidth={3} />
                            </View>
                            <View style={styles.selBadge}>
                              <Text style={styles.selBadgeTxt}>ON</Text>
                            </View>
                          </View>
                        )}
                      </View>
                      <View style={styles.garmentFooter}>
                        <Text style={[styles.garmentName, onCanvas && styles.garmentNameSel]} numberOfLines={2}>
                          {item.name}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          <View style={{ height: count > 0 ? 8 : 8 }} />
        </ScrollView>

        {/* ── Bottom action bar ── */}
        {count > 0 && (
          <View style={styles.bottomBar}>
            <TouchableOpacity
              onPress={() => {
                const err = validateOutfit();
                if (err) { crossAlert('Incomplete outfit', err); return; }
                setShowSchedule(true);
              }}
              style={styles.calBtn} activeOpacity={0.8}
            >
              <Calendar size={18} color="#a8d8ea" />
              <Text style={styles.calBtnTxt}>Schedule</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                const err = validateOutfit();
                if (err) { crossAlert('Incomplete outfit', err); return; }
                if (isDuplicate) {
                  crossAlert('Already saved', 'This outfit combination is already in your saved outfits.');
                  return;
                }
                setShowSave(true);
              }}
              activeOpacity={0.85}
              style={{ flex: 1 }}
            >
              <LinearGradient
                colors={isDuplicate ? ['#e5e7eb', '#e5e7eb'] : ['#f8c0c8', '#a8d8ea']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={styles.saveBtn}
              >
                <Save size={18} color={isDuplicate ? '#9ca3af' : 'white'} />
                <Text style={[styles.saveBtnTxt, isDuplicate && { color: '#9ca3af' }]}>
                  {isDuplicate ? 'Already Saved' : `Save Look · ${count} piece${count !== 1 ? 's' : ''}`}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        <BottomNavigation currentPage="wardrobe" onNavigate={onNavigate} />

        <ScheduleDatePicker
          visible={showSchedule}
          onClose={() => setShowSchedule(false)}
          onConfirm={(dateKey) => {
            const itemIds = canvasItems.map(ci => ci.item.id);
            const sorted = [...itemIds].sort().join(',');
            const match = savedOutfits.find(o => [...(o.itemIds ?? [])].sort().join(',') === sorted);
            onNavigate('calendar', {
              outfitName: match?.name ?? 'My Outfit',
              outfitType: 'saved',
              itemIds,
              selectedDate: dateKey,
            });
          }}
        />

        {/* ── Save modal ── */}
        <Modal visible={showSave} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={styles.overlay} onPress={() => setShowSave(false)}>
            <Pressable style={styles.sheet} onPress={() => {}}>
              <View style={styles.handle} />
              <Text style={styles.sheetTitle}>Save This Look</Text>
              <Text style={styles.sheetSub}>Give your outfit a name</Text>

              <TextInput
                value={outfitName} onChangeText={setOutfitName}
                placeholder="e.g. Monday Vibes, Work Chic…"
                placeholderTextColor="#9ca3af" style={styles.nameInput} autoFocus
              />

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.previewRow}>
                {canvasItems.map(ci => (
                  <View key={ci.slot} style={styles.previewCard}>
                    <Image
                      source={ci.bgRemovedUri || ci.item.image}
                      style={styles.previewCardImg} contentFit="contain"
                    />
                    <Text style={styles.previewCardName} numberOfLines={1}>{ci.item.name}</Text>
                  </View>
                ))}
              </ScrollView>

              <TouchableOpacity onPress={handleSave} disabled={!outfitName.trim() || saving} activeOpacity={0.85}>
                <LinearGradient
                  colors={saved ? ['#10B981', '#10B981'] : outfitName.trim() ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.saveBtn}
                >
                  {saving && !saved ? <ActivityIndicator size="small" color="white" />
                    : saved ? <><Check size={18} color="white" strokeWidth={3} /><Text style={styles.saveBtnTxt}>Saved!</Text></>
                    : <Text style={[styles.saveBtnTxt, !outfitName.trim() && { color: '#9ca3af' }]}>Save Outfit</Text>}
                </LinearGradient>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>

      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    backgroundColor: 'white', flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  hBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' },

  canvas: {
    backgroundColor: 'white', borderRadius: 20,
    borderWidth: 1.5, borderColor: '#f0d4d8', borderStyle: 'dashed',
    overflow: 'hidden', position: 'relative',
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 12, elevation: 4,
  },
  canvasEmpty: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  canvasEmptyTitle: { fontSize: 16, fontFamily: 'PlusJakartaSans_700Bold', color: '#c4929a' },
  canvasEmptyTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#d4a0a8', textAlign: 'center', paddingHorizontal: 40 },

  canvasItem: { position: 'absolute' },
  canvasItemLoading: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(248,240,244,0.7)', borderRadius: 12,
  },
  canvasRemoveBtn: {
    position: 'absolute', top: 2, right: 2,
    width: 18, height: 18, borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center',
  },

  suggestRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 10, paddingHorizontal: 2,
  },
  suggestLabel: { fontSize: 11, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#f8c0c8', flexShrink: 0 },
  suggestPill: {
    backgroundColor: '#fff0f4', borderRadius: 100, borderWidth: 1, borderColor: '#f8c0c8',
    paddingHorizontal: 10, paddingVertical: 5,
  },
  suggestPillTxt: { fontSize: 11, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#c4929a', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  catBar: {
    backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#f3f4f6', paddingVertical: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 3,
  },
  catContent: { paddingHorizontal: 14, gap: 8, alignItems: 'center' },
  catPill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100,
    backgroundColor: '#f3f4f6', flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  catPillActive: { backgroundColor: '#f8c0c8', shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.4, shadowRadius: 6, elevation: 4 },
  catPillTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  catPillTxtActive: { fontFamily: 'PlusJakartaSans_700Bold', color: 'white', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  catDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#10B981' },
  catCount: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#e5e7eb', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  catCountActive: { backgroundColor: 'rgba(255,255,255,0.35)' },
  catCountTxt: { fontSize: 10, fontFamily: 'PlusJakartaSans_700Bold', color: '#6b7280', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  catCountTxtActive: { color: 'white' },

  gridSection: { paddingHorizontal: 14, paddingTop: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  garmentCard: {
    backgroundColor: 'white', borderRadius: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 3,
    borderWidth: 2.5, borderColor: 'transparent',
  },
  garmentCardSel: { borderColor: '#f8c0c8', shadowColor: '#f8c0c8', shadowOpacity: 0.5, shadowRadius: 10, elevation: 8, transform: [{ scale: 1.03 }] },
  garmentImgWrap: { aspectRatio: 1, position: 'relative', overflow: 'hidden', borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  garmentImg: { width: '100%', height: '100%' },
  selOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(248,192,200,0.18)', alignItems: 'flex-end', justifyContent: 'flex-start', padding: 5 },
  selCheck: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#f8c0c8', alignItems: 'center', justifyContent: 'center', shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, elevation: 4 },
  selBadge: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#f8c0c8', paddingVertical: 4, alignItems: 'center' },
  selBadgeTxt: { fontSize: 10, fontFamily: 'PlusJakartaSans_700Bold', color: 'white', letterSpacing: 1, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  garmentFooter: { padding: 7 },
  garmentName: { fontSize: 10, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  garmentNameSel: { fontFamily: 'PlusJakartaSans_700Bold', color: '#f8c0c8' },

  emptyGrid: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20, gap: 12 },
  emptyGridTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: '#374151' },
  emptyGridSub: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', textAlign: 'center', lineHeight: 20 },
  addBtn: { paddingHorizontal: 24, paddingVertical: 13, borderRadius: 100, marginTop: 4, shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 5 },
  addBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  bottomBar: {
    flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 16,
    backgroundColor: 'white', borderTopWidth: 1, borderTopColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: -3 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 10,
  },
  calBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 14, borderRadius: 100, borderWidth: 1.5, borderColor: '#a8d8ea' },
  calBtnTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#a8d8ea', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 100, paddingVertical: 16, shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 5 },
  saveBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 44 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 6 },
  sheetSub: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginBottom: 18 },
  nameInput: { borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: '#111827', backgroundColor: '#f9fafb', fontFamily: 'PlusJakartaSans_400Regular', marginBottom: 16 },
  previewRow: { gap: 10, marginBottom: 20 },
  previewCard: { width: 78, borderRadius: 12, overflow: 'hidden', backgroundColor: '#f9fafb', alignItems: 'center' },
  previewCardImg: { width: 78, height: 78 },
  previewCardName: { fontSize: 10, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', padding: 6, textAlign: 'center' },
});

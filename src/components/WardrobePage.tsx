import { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Modal, Pressable, TextInput, SafeAreaView, Dimensions, FlatList,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkles, Shirt, Plus, Save, X, Calendar } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';

const { width } = Dimensions.get('window');

interface WardrobePageProps {
  onNavigate: (page: string, data?: any) => void;
}

interface ClothingItem { id: number; name: string; category: string; }
interface CanvasItem extends ClothingItem { canvasId: string; slot: number; }

const ITEMS: ClothingItem[] = [
  { id: 1, name: 'Floral Dress', category: 'Dresses' },
  { id: 2, name: 'Cozy Sweater', category: 'Tops' },
  { id: 3, name: 'Classic Denim', category: 'Bottoms' },
  { id: 4, name: 'White Sneakers', category: 'Shoes' },
  { id: 5, name: 'Leather Jacket', category: 'Tops' },
  { id: 6, name: 'Mini Skirt', category: 'Bottoms' },
  { id: 7, name: 'Pink Handbag', category: 'Bags' },
  { id: 8, name: 'White T-Shirt', category: 'Tops' },
  { id: 9, name: 'Blazer', category: 'Tops' },
  { id: 10, name: 'Casual Shirt', category: 'Tops' },
];

const CATS = ['Tops', 'Bottoms', 'Dresses', 'Shoes', 'Bags', 'Accessories'];
const CAT_EMOJI: Record<string, string> = {
  Dresses: '👗', Tops: '👕', Bottoms: '👖', Shoes: '👟', Bags: '👜', Accessories: '💍',
};

const SLOTS = ['Top', 'Bottom / Dress', 'Shoes', 'Bag / Accessory'];

export function WardrobePage({ onNavigate }: WardrobePageProps) {
  const [selCat, setSelCat] = useState('Tops');
  const [canvas, setCanvas] = useState<CanvasItem[]>([]);
  const [showSave, setShowSave] = useState(false);
  const [outfitName, setOutfitName] = useState('');
  const [savedMsg, setSavedMsg] = useState(false);

  const filteredItems = ITEMS.filter(i => i.category === selCat);

  const addToCanvas = (item: ClothingItem) => {
    // Find an empty slot or add to next slot
    const slotIdx = Math.min(canvas.length, SLOTS.length - 1);
    const canvasId = `${item.id}-${Date.now()}`;
    setCanvas(prev => {
      // Replace if slot already taken
      const filtered = prev.filter(c => c.slot !== slotIdx);
      return [...filtered, { ...item, canvasId, slot: slotIdx }];
    });
  };

  const removeFromCanvas = (canvasId: string) =>
    setCanvas(prev => prev.filter(c => c.canvasId !== canvasId));

  const handleSave = () => {
    if (!outfitName.trim()) return;
    setSavedMsg(true);
    setShowSave(false);
    setTimeout(() => { setSavedMsg(false); setCanvas([]); setOutfitName(''); }, 1800);
  };

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>

        <View style={s.header}>
          <View style={{ width: 40 }} />
          <Text style={s.headerTitle}>Mix & Match Studio</Text>
          {canvas.length > 0 ? (
            <TouchableOpacity onPress={() => setShowSave(true)} style={s.saveIconBtn} activeOpacity={0.8}>
              <Save size={20} color="white" />
            </TouchableOpacity>
          ) : <View style={{ width: 40 }} />}
        </View>

        <View style={s.body}>
          {/* Canvas / outfit preview */}
          <View style={s.canvas}>
            <LinearGradient colors={['#fff0f4', '#e8f6fb']} style={s.canvasInner}>
              {savedMsg && (
                <LinearGradient colors={['#10B981', '#10B981']} style={s.savedBanner}>
                  <Text style={s.savedBannerTxt}>✓ Outfit saved!</Text>
                </LinearGradient>
              )}

              {canvas.length === 0 ? (
                <View style={s.emptyCanvas}>
                  <Sparkles size={40} color="#f8c0c8" />
                  <Text style={s.emptyCanvasTitle}>Build Your Outfit</Text>
                  <Text style={s.emptyCanvasSub}>Tap items below to add them here</Text>
                </View>
              ) : (
                <View style={s.canvasItems}>
                  {SLOTS.map((slotLabel, slotIdx) => {
                    const item = canvas.find(c => c.slot === slotIdx);
                    return (
                      <View key={slotLabel} style={s.canvasSlot}>
                        {item ? (
                          <TouchableOpacity onPress={() => removeFromCanvas(item.canvasId)} style={s.canvasChip} activeOpacity={0.8}>
                            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.canvasChipGrad}>
                              <Text style={s.canvasChipEmoji}>{CAT_EMOJI[item.category] || '👗'}</Text>
                              <Text style={s.canvasChipName} numberOfLines={1}>{item.name}</Text>
                              <X size={14} color="white" />
                            </LinearGradient>
                          </TouchableOpacity>
                        ) : (
                          <View style={s.emptySlot}>
                            <Text style={s.emptySlotTxt}>{slotLabel}</Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </LinearGradient>
          </View>

          {/* Category tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.catRow} style={s.catScroll}>
            {CATS.map(c => (
              <TouchableOpacity key={c} onPress={() => setSelCat(c)} activeOpacity={0.8}>
                {c === selCat ? (
                  <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.catPill}>
                    <Text style={[s.catPillTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{c}</Text>
                  </LinearGradient>
                ) : (
                  <View style={s.catPill}>
                    <Text style={s.catPillTxt}>{c}</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Items list */}
          <FlatList
            data={filteredItems}
            keyExtractor={i => String(i.id)}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.itemsRow}
            renderItem={({ item }) => {
              const onCanvas = canvas.some(c => c.id === item.id);
              return (
                <TouchableOpacity onPress={() => addToCanvas(item)} activeOpacity={0.8}>
                  <View style={[s.itemCard, onCanvas && s.itemCardActive]}>
                    <LinearGradient
                      colors={onCanvas ? ['#f8c0c8', '#a8d8ea'] : ['#f9fafb', '#f3f4f6']}
                      style={s.itemCardGrad}
                    >
                      <Text style={s.itemEmoji}>{CAT_EMOJI[item.category] || '👕'}</Text>
                    </LinearGradient>
                    <Text style={[s.itemName, onCanvas && { color: '#f8c0c8', fontFamily: 'PlusJakartaSans_700Bold' }]} numberOfLines={2}>{item.name}</Text>
                    {onCanvas && (
                      <View style={s.checkBadge}>
                        <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={s.checkBadgeInner}>
                          <Text style={{ color: 'white', fontSize: 10, fontFamily: 'PlusJakartaSans_700Bold' }}>✓</Text>
                        </LinearGradient>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </View>

        {/* Bottom action row */}
        {canvas.length > 0 && (
          <View style={s.bottomBar}>
            <TouchableOpacity onPress={() => setCanvas([])} style={s.clearBtn} activeOpacity={0.8}>
              <X size={18} color="#6b7280" />
              <Text style={s.clearBtnTxt}>Clear</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowSave(true)} activeOpacity={0.85} style={{ flex: 1 }}>
              <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.saveBtn}>
                <Save size={18} color="white" />
                <Text style={s.saveBtnTxt}>Save Outfit</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        <BottomNavigation currentPage="wardrobe" onNavigate={onNavigate} />

        {/* Save modal */}
        <Modal visible={showSave} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowSave(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <Text style={s.sheetTitle}>Save Outfit</Text>
              <Text style={s.sheetSub}>Give your outfit a name so you can find it later</Text>
              <TextInput
                value={outfitName}
                onChangeText={setOutfitName}
                placeholder="e.g. Monday Vibes"
                placeholderTextColor="#9ca3af"
                style={s.nameInput}
                autoFocus
              />
              <View style={s.sheetItems}>
                {canvas.map(c => (
                  <View key={c.canvasId} style={s.sheetItem}>
                    <Text style={s.sheetItemEmoji}>{CAT_EMOJI[c.category] || '👗'}</Text>
                    <Text style={s.sheetItemName}>{c.name}</Text>
                  </View>
                ))}
              </View>
              <TouchableOpacity onPress={handleSave} disabled={!outfitName.trim()} activeOpacity={0.85}>
                <LinearGradient
                  colors={outfitName.trim() ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={s.saveBtn}
                >
                  <Text style={[s.saveBtnTxt, !outfitName.trim() && { color: '#9ca3af' }]}>Save Outfit</Text>
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { onNavigate('calendar'); setShowSave(false); }} style={[s.calBtn]} activeOpacity={0.8}>
                <Calendar size={18} color="#a8d8ea" />
                <Text style={s.calBtnTxt}>Schedule to Calendar</Text>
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
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  saveIconBtn: { width: 40, height: 40, borderRadius: 12, overflow: 'hidden' },
  body: { flex: 1, paddingTop: 16, gap: 12 },
  canvas: { marginHorizontal: 16, borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 4 },
  canvasInner: { minHeight: 180, padding: 16, position: 'relative' },
  savedBanner: { position: 'absolute', top: 0, left: 0, right: 0, paddingVertical: 10, alignItems: 'center', zIndex: 10 },
  savedBannerTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  emptyCanvas: { alignItems: 'center', justifyContent: 'center', paddingVertical: 32, gap: 8 },
  emptyCanvasTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a' },
  emptyCanvasSub: { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af' },
  canvasItems: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  canvasSlot: {},
  canvasChip: {},
  canvasChipGrad: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 100 },
  canvasChipEmoji: { fontSize: 18 },
  canvasChipName: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white', maxWidth: 100 },
  emptySlot: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 100, borderWidth: 1.5, borderColor: 'rgba(248,192,200,0.4)', borderStyle: 'dashed' },
  emptySlotTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af' },
  catScroll: { flexGrow: 0 },
  catRow: { paddingHorizontal: 16, gap: 8 },
  catPill: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 100, backgroundColor: '#f3f4f6' },
  catPillTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  itemsRow: { paddingHorizontal: 16, gap: 12, paddingBottom: 16 },
  itemCard: { width: 100, borderRadius: 14, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  itemCardActive: { shadowColor: '#f8c0c8', shadowOpacity: 0.3, elevation: 5 },
  itemCardGrad: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  itemEmoji: { fontSize: 36 },
  itemName: { fontSize: 11, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', textAlign: 'center', padding: 8, backgroundColor: 'white' },
  checkBadge: { position: 'absolute', top: 6, right: 6 },
  checkBadgeInner: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  bottomBar: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  clearBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 18, backgroundColor: '#f3f4f6', borderRadius: 100 },
  clearBtnTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium', color: '#6b7280' },
  saveBtn: { height: 52, borderRadius: 100, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 5 },
  saveBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 6 },
  sheetSub: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginBottom: 16 },
  nameInput: { borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: '#111827', backgroundColor: '#f9fafb', fontFamily: 'PlusJakartaSans_400Regular', marginBottom: 16 },
  sheetItems: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  sheetItem: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#f3f4f6', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 100 },
  sheetItemEmoji: { fontSize: 16 },
  sheetItemName: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  calBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, paddingVertical: 14, borderRadius: 100, borderWidth: 1.5, borderColor: '#a8d8ea' },
  calBtnTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#a8d8ea' },
});

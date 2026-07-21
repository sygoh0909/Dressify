// src/components/HomePage.tsx
import { useState, useCallback, memo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Modal,
  FlatList, Pressable, useWindowDimensions,
  KeyboardAvoidingView, Platform, TextInput, ScrollView, StatusBar, Vibration,
} from 'react-native';
import { crossAlert } from '../services/alert';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Search, Plus, Camera, Upload, X, Edit2, Trash2, Check } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import * as ImagePicker from 'expo-image-picker';

interface ClothingItem {
  id: string; name: string; category: string;
  subCategory?: string; image: string; colors?: string[];
  occasions?: string[]; styles?: string[]; notes?: string;
}

interface Props {
  onNavigate: (page: string, data?: any) => void;
  clothingItems: ClothingItem[];
  updateClothingItem: (item: ClothingItem) => void;
  deleteClothingItem: (id: string) => void;
  bulkDeleteItems: (ids: string[]) => Promise<void>;
  favIds: string[];
  onFavsChange: (ids: string[]) => void;
  autoShowAdd?: boolean;
}

const ALL_CATS  = ['All', 'Tops', 'Bottoms', 'Dresses', 'Jumpsuits', 'Outerwear'];
const EDIT_CATS = ['Tops', 'Bottoms', 'Dresses', 'Jumpsuits', 'Outerwear'];

const emojiFor = (cat: string) =>
  ({ Tops: '👕', Bottoms: '👖', Dresses: '👗', Jumpsuits: '🩱', Outerwear: '🧥' }[cat] ?? '👗');

export function HomePage({ onNavigate, clothingItems, updateClothingItem, deleteClothingItem, bulkDeleteItems, favIds, onFavsChange, autoShowAdd }: Props) {
  const { width } = useWindowDimensions();
  const CARD = (width - 48) / 2;
  const [cat, setCat]   = useState('All');
  const [query, setQuery] = useState('');

  // Bulk select
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const enterSelectMode = (id: string) => {
    Vibration.vibrate(30);
    setSelectMode(true);
    setSelectedIds(new Set([id]));
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (next.size === 0) {
        setSelectMode(false);
      }
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  const bulkDelete = () => {
    const count = selectedIds.size;
    if (count === 0) return;
    crossAlert(
      `Delete ${count} item${count !== 1 ? 's' : ''}?`,
      'These items will be permanently removed from your wardrobe along with any related outfits.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => {
          const ids = [...selectedIds];
          onFavsChange(favIds.filter(f => !selectedIds.has(f)));
          bulkDeleteItems(ids);
          exitSelectMode();
        }},
      ],
    );
  };

  // Modals
  const [showAdd, setShowAdd]           = useState(autoShowAdd ?? false);
  const [selected, setSelected]         = useState<ClothingItem | null>(null);
  const [editing, setEditing]           = useState(false);
  const [delConfirm, setDelConfirm]     = useState(false);
  const [editName, setEditName]         = useState('');
  const [editCat, setEditCat]           = useState('');

  const visible = clothingItems.filter(i => {
    if (cat !== 'All' && i.category !== cat) return false;
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      i.name.toLowerCase().includes(q) ||
      i.category.toLowerCase().includes(q) ||
      (i.subCategory?.toLowerCase().includes(q) ?? false)
    );
  });

  const openItem = (item: ClothingItem) => {
    if (selectMode) { toggleSelect(item.id); return; }
    setSelected(item);
    setEditName(item.name);
    setEditCat(item.category);
    setEditing(false);
    setDelConfirm(false);
  };

  const closeDetail = () => { setSelected(null); setEditing(false); setDelConfirm(false); };

  const saveEdit = () => {
    if (!selected || !editName.trim()) return;
    const updated = { ...selected, name: editName.trim(), category: editCat };
    updateClothingItem(updated);
    setSelected(updated);
    setEditing(false);
  };

  const doDelete = () => {
    if (!selected) return;
    crossAlert(
      'Delete item?',
      `"${selected.name}" will be permanently removed from your wardrobe along with any related outfits.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => {
          const id = selected.id;
          closeDetail();
          onFavsChange(favIds.filter(f => f !== id));
          deleteClothingItem(id);
        }},
      ],
    );
  };

  // ── Camera — opens device camera ────────────────────────────
  const openCamera = async () => {
    setShowAdd(false);
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      crossAlert('Permission needed', 'Please allow camera access in your phone settings.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled) {
      onNavigate('add-items', { imageUri: result.assets[0].uri });
    }
  };

  // ── Gallery — opens photo library (multi-select supported) ──
  const openGallery = async () => {
    setShowAdd(false);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      crossAlert('Permission needed', 'Please allow photo library access in your phone settings.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 20,
      quality: 0.85,
      orderedSelection: true,
    });
    if (!result.canceled) {
      const uris = result.assets.map(a => a.uri);
      if (uris.length > 1) {
        onNavigate('add-items', { batchImageUris: uris });
      } else {
        onNavigate('add-items', { imageUri: uris[0] });
      }
    }
  };

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>

        {/* Header */}
        <View style={s.header}>
          {selectMode ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <TouchableOpacity onPress={exitSelectMode} hitSlop={10}>
                <Text style={{ fontSize: 15, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#6b7280' }}>Cancel</Text>
              </TouchableOpacity>
              <Text style={s.headerTitle}>{selectedIds.size} selected</Text>
              <TouchableOpacity onPress={bulkDelete} disabled={selectedIds.size === 0} hitSlop={10}>
                <Trash2 size={22} color={selectedIds.size > 0 ? '#dc2626' : '#d1d5db'} />
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={s.headerTitle}>My Closet</Text>
          )}
        </View>

        {/* Search bar */}
        <View style={s.searchRow}>
          <Search size={18} color="#9ca3af" style={s.searchIcon} />
          <TextInput
            placeholder="Search by name or type…" value={query} onChangeText={setQuery}
            style={s.searchInput} placeholderTextColor="#9ca3af"
          />
          {!!query && (
            <TouchableOpacity onPress={() => setQuery('')} hitSlop={10}>
              <X size={16} color="#9ca3af" />
            </TouchableOpacity>
          )}
        </View>

        {/* Category filter pills */}
        <View style={s.catWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.catContent}
            bounces={false}
          >
            {ALL_CATS.map(c => {
              const active = cat === c;
              return (
                <TouchableOpacity
                  key={c}
                  onPress={() => setCat(c)}
                  activeOpacity={0.75}
                  style={[s.pill, active && s.pillActive]}
                >
                  <Text style={[s.pillTxt, active && s.pillTxtActive]}>
                    {c}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Count */}
        <Text style={s.countTxt}>
          {visible.length} item{visible.length !== 1 ? 's' : ''}
        </Text>

        {/* Grid */}
        <FlatList
          data={visible}
          keyExtractor={i => i.id}
          numColumns={2}
          columnWrapperStyle={s.row}
          contentContainerStyle={s.grid}
          showsVerticalScrollIndicator={false}
          scrollEnabled={visible.length > 2}
          extraData={selectMode ? [...selectedIds].join(',') : ''}
          removeClippedSubviews={true}
          maxToRenderPerBatch={8}
          windowSize={5}
          initialNumToRender={8}
          renderItem={({ item }) => {
            const isSelected = selectMode && selectedIds.has(item.id);
            return (
              <TouchableOpacity
                style={[s.card, { width: CARD }, isSelected && s.cardSelected]}
                onPress={() => openItem(item)}
                onLongPress={() => !selectMode && enterSelectMode(item.id)}
                activeOpacity={0.88}
              >
                <View style={s.cardImg}>
                  {item.image
                    ? <Image source={item.image} style={StyleSheet.absoluteFill} contentFit="contain" cachePolicy="memory-disk" recyclingKey={item.id} />
                    : (
                      <>
                        <LinearGradient colors={['#fdf2f8', '#e0f3ff']} style={StyleSheet.absoluteFill} />
                        <Text style={s.cardEmoji}>{emojiFor(item.category)}</Text>
                      </>
                    )}
                  {selectMode && (
                    <View style={[s.selectCircle, isSelected && s.selectCircleActive]}>
                      {isSelected && <Check size={14} color="white" strokeWidth={3} />}
                    </View>
                  )}
                </View>
                <View style={s.cardInfo}>
                  <Text style={s.cardName} numberOfLines={1}>{item.name}</Text>
                  <Text style={s.cardCat}>{item.category}</Text>
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={{ fontSize: 52 }}>👗</Text>
              <Text style={s.emptyTitle}>No items found</Text>
              <Text style={s.emptySub}>{query ? 'Try a different search' : 'Tap + to add clothes'}</Text>
            </View>
          }
        />

        {/* FAB */}
        <View style={s.fabWrap}>
          <TouchableOpacity onPress={() => setShowAdd(true)} activeOpacity={0.85}>
            <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.fab}>
              <Plus size={20} color="white" />
              <Text style={s.fabTxt}>Add Items</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <BottomNavigation currentPage="home" onNavigate={onNavigate} />

        {/* ── Add Items sheet ───────────────────────────────── */}
        <Modal visible={showAdd} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowAdd(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.handle} />
              <View style={s.sheetHdr}>
                <Text style={s.sheetTitle}>Add Clothing Item</Text>
                <TouchableOpacity onPress={() => setShowAdd(false)} style={s.closeBtn} hitSlop={10}>
                  <X size={22} color="#374151" />
                </TouchableOpacity>
              </View>

              <LinearGradient colors={['#fff0f4', '#e8f6fb']} style={s.camPreview}>
                <Camera size={52} color="#f8c0c8" />
                <Text style={s.camTitle}>Add to Your Closet</Text>
                <Text style={s.camSub}>Take a photo or pick from gallery</Text>
              </LinearGradient>

              {/* Take Photo — real camera */}
              <TouchableOpacity onPress={openCamera} activeOpacity={0.85} style={{ marginTop: 16 }}>
                <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.actionBtn}>
                  <Camera size={20} color="white" />
                  <Text style={s.actionTxt}>Take Photo</Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* Gallery */}
              <TouchableOpacity onPress={openGallery} activeOpacity={0.85} style={{ marginTop: 12 }}>
                <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.actionBtn}>
                  <Upload size={20} color="white" />
                  <Text style={s.actionTxt}>Upload from Gallery</Text>
                </LinearGradient>
              </TouchableOpacity>

              <View style={[s.tipsBox, { marginTop: 16 }]}>
                <Text style={s.tipsTitle}>Tips</Text>
                <Text style={s.tip}>• Good lighting gives better results</Text>
                <Text style={s.tip}>• Use a plain background</Text>
                <Text style={s.tip}>• Centre the item in frame</Text>
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* ── Item detail / edit / delete sheet ─────────────── */}
        <Modal visible={!!selected} transparent animationType="slide" statusBarTranslucent>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <Pressable style={s.overlay} onPress={closeDetail}>
              <Pressable style={[s.sheet, { maxHeight: '86%' }]} onPress={() => {}}>
                <View style={s.handle} />
                <View style={s.sheetHdr}>
                  <Text style={s.sheetTitle}>
                    {editing ? 'Edit Item' : 'Item Details'}
                  </Text>
                  <TouchableOpacity onPress={closeDetail} style={s.closeBtn} hitSlop={10}>
                    <X size={22} color="#374151" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  {selected && (
                    <>
                      {/* Image */}
                      <View style={s.detailImg}>
                        {selected.image
                          ? <Image source={selected.image} style={StyleSheet.absoluteFill} contentFit="contain" cachePolicy="memory-disk" />
                          : (
                            <LinearGradient colors={['#fdf2f8', '#e0f3ff']} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
                              <Text style={{ fontSize: 64 }}>{emojiFor(selected.category)}</Text>
                            </LinearGradient>
                          )}
                      </View>

                      {editing ? (
                        /* EDIT */
                        <View style={s.section}>
                          <Text style={s.fieldLabel}>Item Name</Text>
                          <TextInput
                            value={editName} onChangeText={setEditName}
                            style={s.editInput} placeholder="Item name"
                            placeholderTextColor="#9ca3af" autoFocus
                          />
                          <Text style={[s.fieldLabel, { marginTop: 16 }]}>Category</Text>
                          <View style={s.chipRow}>
                            {EDIT_CATS.map(c => (
                              <TouchableOpacity key={c} onPress={() => setEditCat(c)} activeOpacity={0.8}>
                                {c === editCat
                                  ? <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.chip}><Text style={[s.chipTxt, { color: 'white' }]}>{c}</Text></LinearGradient>
                                  : <View style={s.chip}><Text style={s.chipTxt}>{c}</Text></View>}
                              </TouchableOpacity>
                            ))}
                          </View>
                          <TouchableOpacity onPress={saveEdit} activeOpacity={0.85} style={{ marginTop: 20 }}>
                            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.actionBtn}>
                              <Text style={s.actionTxt}>Save Changes</Text>
                            </LinearGradient>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => setEditing(false)} style={[s.cancelBtn, { marginTop: 12 }]}>
                            <Text style={s.cancelTxt}>Cancel</Text>
                          </TouchableOpacity>
                        </View>

                      ) : (
                        /* VIEW */
                        <View style={s.section}>
                          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                            <View style={{ flex: 1 }}>
                              <Text style={s.viewSub}>Item Name</Text>
                              <Text style={s.viewVal}>{selected.name}</Text>
                            </View>
                            <View style={s.badge}>
                              <Text style={s.badgeTxt}>{selected.category}</Text>
                            </View>
                          </View>
                          {!!selected.colors?.length && (
                            <View style={{ marginTop: 14 }}>
                              <Text style={s.viewSub}>Colors</Text>
                              <Text style={s.viewValSm}>{selected.colors.join(', ')}</Text>
                            </View>
                          )}

                          <TouchableOpacity
                            onPress={() => { closeDetail(); onNavigate('add-items', { editItem: selected }); }}
                            activeOpacity={0.85} style={{ marginTop: 20 }}
                          >
                            <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.actionBtn}>
                              <Edit2 size={18} color="white" />
                              <Text style={s.actionTxt}>Edit Item</Text>
                            </LinearGradient>
                          </TouchableOpacity>

                          <TouchableOpacity onPress={doDelete} style={[s.deleteOutlineBtn, { marginTop: 12 }]}>
                            <Trash2 size={18} color="#dc2626" />
                            <Text style={{ color: '#dc2626', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 15 }}>Delete Item</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </>
                  )}
                </ScrollView>
              </Pressable>
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>

      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: {
    backgroundColor: 'white', paddingHorizontal: 16, paddingVertical: 16,
    alignItems: 'center', justifyContent: 'center', minHeight: 68,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },

  searchRow: {
    flexDirection: 'row', alignItems: 'center', margin: 16,
    backgroundColor: '#f9fafb', borderRadius: 100,
    borderWidth: 1.5, borderColor: '#e5e7eb', paddingHorizontal: 14,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#111827', fontFamily: 'PlusJakartaSans_400Regular' },

  catWrapper: { marginBottom: 6 },
  catContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 100,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillActive: {
    backgroundColor: '#f8c0c8',
    shadowColor: '#f8c0c8',
    shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.4, shadowRadius: 6, elevation: 4,
  },
  pillTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  pillTxtActive: { fontFamily: 'PlusJakartaSans_700Bold', color: 'white', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  countTxt: { fontSize: 13, color: '#6b7280', fontFamily: 'PlusJakartaSans_400Regular', paddingHorizontal: 16, paddingBottom: 8 },

  grid: { paddingHorizontal: 16, paddingBottom: 140 },
  row: { gap: 16, marginBottom: 16 },
  card: {
    backgroundColor: 'white', borderRadius: 18, overflow: 'hidden',
    borderWidth: 2, borderColor: 'transparent',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 4,
  },
  cardSelected: {
    borderColor: '#f8c0c8',
    shadowColor: '#f8c0c8', shadowOpacity: 0.3,
  },
  cardImg: { aspectRatio: 3 / 4, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' },
  cardEmoji: { fontSize: 48 },
  selectCircle: {
    position: 'absolute', top: 8, right: 8,
    width: 24, height: 24, borderRadius: 12,
    borderWidth: 2, borderColor: 'white',
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center', justifyContent: 'center',
  },
  selectCircleActive: {
    backgroundColor: '#f8c0c8', borderColor: '#f8c0c8',
  },

  cardInfo: { padding: 10 },
  cardName: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#111827', marginBottom: 3 },
  cardCat: { fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },

  empty: { alignItems: 'center', paddingVertical: 72, gap: 10 },
  emptyTitle: { fontSize: 16, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#6b7280' },
  emptySub: { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', textAlign: 'center' },

  fabWrap: { alignItems: 'flex-end', paddingVertical: 10, paddingHorizontal: 20 },
  fab: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, paddingVertical: 16, borderRadius: 100 },
  fabTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, textAlignVertical: 'center', includeFontPadding: false },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 44 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetHdr: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  closeBtn: { padding: 8, borderRadius: 20, backgroundColor: '#f3f4f6' },

  camPreview: { aspectRatio: 16 / 9, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 2, borderColor: 'rgba(248,192,200,0.3)', borderStyle: 'dashed' },
  camTitle: { fontSize: 16, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  camSub: { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', textAlign: 'center', paddingHorizontal: 24 },

  actionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 100, paddingVertical: 17 },
  actionTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  tipsBox: { backgroundColor: '#f9fafb', borderRadius: 14, padding: 16 },
  tipsTitle: { fontSize: 13, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 8 },
  tip: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginBottom: 4 },

  detailImg: { aspectRatio: 4 / 3, backgroundColor: '#f3f4f6', borderRadius: 20, overflow: 'hidden', marginBottom: 20 },
  section: { paddingBottom: 12 },
  fieldLabel: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', marginBottom: 8 },
  editInput: { borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: '#111827', backgroundColor: '#f9fafb', fontFamily: 'PlusJakartaSans_400Regular' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, backgroundColor: '#f3f4f6', justifyContent: 'center', alignItems: 'center' },
  chipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  viewSub: { fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginBottom: 4 },
  viewVal: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  viewValSm: { fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100, backgroundColor: '#fde8ed' },
  badgeTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#f8c0c8', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },

  cancelBtn: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6', borderRadius: 100, paddingVertical: 17 },
  cancelTxt: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 15 },
  deleteOutlineBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#fef2f2', borderRadius: 100, paddingVertical: 17 },

  delBox: { backgroundColor: '#fef2f2', borderRadius: 16, padding: 16, gap: 8 },
  delTitle: { fontSize: 16, fontFamily: 'PlusJakartaSans_700Bold', color: '#dc2626' },
  delSub: { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
  delBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#dc2626', borderRadius: 100, paddingVertical: 17 },
  delBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
});

import { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  TextInput, Image, Modal, FlatList, Dimensions, Pressable, SafeAreaView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, Search, Plus, Camera, Upload, X, Edit2, Trash2 } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';

const { width } = Dimensions.get('window');
const CARD = (width - 48) / 2;

interface ClothingItem {
  id: number; name: string; category: string;
  subCategory?: string; image: string; colors?: string[];
  seasons?: string[]; occasions?: string[]; notes?: string;
}

interface HomePageProps {
  onNavigate: (page: string) => void;
  clothingItems: ClothingItem[];
  updateClothingItem: (item: ClothingItem) => void;
  deleteClothingItem: (id: number) => void;
}

const CATEGORIES = ['All', 'Tops', 'Bottoms', 'Dresses', 'Shoes', 'Accessories', 'Bags'];

export function HomePage({ onNavigate, clothingItems, updateClothingItem, deleteClothingItem }: HomePageProps) {
  const [cat, setCat] = useState('All');
  const [query, setQuery] = useState('');
  const [favs, setFavs] = useState<number[]>([]);
  const [showScan, setShowScan] = useState(false);
  const [selected, setSelected] = useState<ClothingItem | null>(null);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCat, setEditCat] = useState('');

  const items = clothingItems.filter(i =>
    (cat === 'All' || i.category === cat) &&
    i.name.toLowerCase().includes(query.toLowerCase())
  );

  const toggleFav = (id: number) =>
    setFavs(p => p.includes(id) ? p.filter(f => f !== id) : [...p, id]);

  const openItem = (item: ClothingItem) => {
    setSelected(item); setEditName(item.name); setEditCat(item.category); setEditing(false);
  };

  const saveEdit = () => {
    if (selected && editName.trim()) {
      const updated = { ...selected, name: editName.trim(), category: editCat };
      updateClothingItem(updated); setSelected(updated); setEditing(false);
    }
  };

  const doDelete = () => {
    if (selected) { deleteClothingItem(selected.id); setFavs(p => p.filter(f => f !== selected.id)); setSelected(null); }
  };

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>

        {/* Header */}
        <View style={s.header}>
          <Text style={s.headerTitle}>My Closet</Text>
        </View>

        {/* Search */}
        <View style={s.searchWrap}>
          <Search size={18} color="#9ca3af" style={s.searchIcon} />
          <TextInput
            placeholder="Search for cute clothes…"
            value={query} onChangeText={setQuery}
            style={s.searchInput} placeholderTextColor="#9ca3af"
          />
        </View>

        {/* Categories */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.catRow} style={s.catScroll}>
          {CATEGORIES.map(c => (
            <TouchableOpacity key={c} onPress={() => setCat(c)} activeOpacity={0.8}>
              {c === cat ? (
                <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={[s.pill, s.pillActive]}>
                  <Text style={[s.pillTxt, s.pillTxtActive]}>{c}</Text>
                </LinearGradient>
              ) : (
                <View style={s.pill}>
                  <Text style={s.pillTxt}>{c}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={s.countTxt}>{items.length} item{items.length !== 1 ? 's' : ''} in your closet</Text>

        {/* Grid */}
        <FlatList
          data={items}
          keyExtractor={i => String(i.id)}
          numColumns={2}
          columnWrapperStyle={s.row}
          contentContainerStyle={s.grid}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity style={s.card} onPress={() => openItem(item)} activeOpacity={0.88}>
              <View style={s.cardImg}>
                {item.image ? (
                  <Image source={{ uri: item.image }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                ) : (
                  <LinearGradient colors={['#fdf2f8', '#e0f3ff']} style={StyleSheet.absoluteFill} />
                )}
                <TouchableOpacity style={s.heartBtn} onPress={() => toggleFav(item.id)} hitSlop={6}>
                  <Heart size={16} color={favs.includes(item.id) ? '#f8c0c8' : '#d1d5db'} fill={favs.includes(item.id) ? '#f8c0c8' : 'none'} />
                </TouchableOpacity>
              </View>
              <View style={s.cardInfo}>
                <Text style={s.cardName} numberOfLines={1}>{item.name}</Text>
                <Text style={s.cardCat}>{item.category}</Text>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyEmoji}>👗</Text>
              <Text style={s.emptyTitle}>No items found</Text>
              <Text style={s.emptySub}>Try adjusting your search or filters</Text>
            </View>
          }
        />

        {/* FAB */}
        <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.fab}>
          <TouchableOpacity onPress={() => setShowScan(true)} style={s.fabInner} activeOpacity={0.85}>
            <Plus size={20} color="white" />
            <Text style={s.fabTxt}>Add Items</Text>
          </TouchableOpacity>
        </LinearGradient>

        <BottomNavigation currentPage="home" onNavigate={onNavigate} />

        {/* ── Scan Overlay Modal ── */}
        <Modal visible={showScan} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowScan(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <View style={s.sheetHeader}>
                <Text style={s.sheetTitle}>Capture Item</Text>
                <TouchableOpacity onPress={() => setShowScan(false)} style={s.closeBtn} hitSlop={8}>
                  <X size={22} color="#374151" />
                </TouchableOpacity>
              </View>

              {/* Camera preview */}
              <LinearGradient colors={['#fff0f4', '#e8f6fb']} style={s.camPreview}>
                <Camera size={60} color="#f8c0c8" />
                <Text style={s.camTitle}>Add to Your Closet</Text>
                <Text style={s.camSub}>Take a photo or upload from your gallery</Text>
              </LinearGradient>

              <TouchableOpacity
                onPress={() => { setShowScan(false); onNavigate('add-items'); }}
                style={{ marginTop: 16 }} activeOpacity={0.85}
              >
                <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.actionBtn}>
                  <Camera size={20} color="white" />
                  <Text style={s.actionBtnTxt}>Take Photo</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => { setShowScan(false); onNavigate('add-items'); }}
                style={{ marginTop: 12 }} activeOpacity={0.85}
              >
                <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.actionBtn}>
                  <Upload size={20} color="white" />
                  <Text style={s.actionBtnTxt}>Upload from Gallery</Text>
                </LinearGradient>
              </TouchableOpacity>

              <View style={s.tipsBox}>
                <Text style={s.tipsTitle}>💡 Tips for Best Results</Text>
                {['Use good lighting', 'Center the item in frame', 'Use a plain background'].map(t => (
                  <Text key={t} style={s.tip}>• {t}</Text>
                ))}
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* ── Item Detail Modal ── */}
        <Modal visible={!!selected} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setSelected(null)}>
            <Pressable style={[s.sheet, { maxHeight: '90%' }]} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <View style={s.sheetHeader}>
                <Text style={s.sheetTitle}>Item Details</Text>
                <TouchableOpacity onPress={() => setSelected(null)} style={s.closeBtn} hitSlop={8}>
                  <X size={22} color="#374151" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {selected && (
                  <>
                    <View style={s.detailImg}>
                      {selected.image ? (
                        <Image source={{ uri: selected.image }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                      ) : (
                        <LinearGradient colors={['#fdf2f8', '#e0f3ff']} style={StyleSheet.absoluteFill} />
                      )}
                    </View>

                    <View style={{ marginBottom: 20 }}>
                      {editing ? (
                        <>
                          <Text style={s.fieldLabel}>Item Name</Text>
                          <TextInput value={editName} onChangeText={setEditName} style={s.editInput} placeholder="Enter item name" placeholderTextColor="#9ca3af" />
                          <Text style={[s.fieldLabel, { marginTop: 16 }]}>Category</Text>
                          <View style={s.catPicker}>
                            {['Tops','Bottoms','Dresses','Shoes','Accessories','Bags'].map(c => (
                              <TouchableOpacity key={c} onPress={() => setEditCat(c)} activeOpacity={0.8}>
                                {c === editCat ? (
                                  <LinearGradient colors={['#f8c0c8','#f8c0c8']} style={s.catOpt}>
                                    <Text style={[s.catOptTxt, { color: 'white' }]}>{c}</Text>
                                  </LinearGradient>
                                ) : (
                                  <View style={s.catOpt}>
                                    <Text style={s.catOptTxt}>{c}</Text>
                                  </View>
                                )}
                              </TouchableOpacity>
                            ))}
                          </View>
                        </>
                      ) : (
                        <>
                          <Text style={s.viewSubLabel}>Item Name</Text>
                          <Text style={s.viewValue}>{selected.name}</Text>
                          <Text style={[s.viewSubLabel, { marginTop: 14 }]}>Category</Text>
                          <Text style={s.viewValueSm}>{selected.category}</Text>
                          {selected.colors?.length ? <>
                            <Text style={[s.viewSubLabel, { marginTop: 14 }]}>Colors</Text>
                            <Text style={s.viewValueSm}>{selected.colors.join(', ')}</Text>
                          </> : null}
                        </>
                      )}
                    </View>

                    {editing ? (
                      <>
                        <TouchableOpacity onPress={saveEdit} activeOpacity={0.85}>
                          <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.actionBtn}>
                            <Text style={s.actionBtnTxt}>Save Changes</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setEditing(false)} style={s.cancelBtn}>
                          <Text style={s.cancelTxt}>Cancel</Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                      <>
                        <TouchableOpacity onPress={() => setEditing(true)} activeOpacity={0.85}>
                          <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.actionBtn}>
                            <Edit2 size={18} color="white" />
                            <Text style={s.actionBtnTxt}>Edit Item</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={doDelete} style={s.deleteBtn}>
                          <Trash2 size={18} color="#dc2626" />
                          <Text style={s.deleteTxt}>Delete Item</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </>
                )}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>

      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: {
    backgroundColor: 'white', paddingHorizontal: 16, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  searchWrap: {
    margin: 16, backgroundColor: '#f9fafb', borderRadius: 100,
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#e5e7eb', paddingHorizontal: 14,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#111827', fontFamily: 'PlusJakartaSans_400Regular' },
  catScroll: { flexGrow: 0 },
  catRow: { paddingHorizontal: 16, gap: 8, paddingBottom: 12 },
  pill: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 100, backgroundColor: '#f3f4f6' },
  pillActive: {
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.4, shadowRadius: 6, elevation: 4,
  },
  pillTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  pillTxtActive: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' },
  countTxt: { fontSize: 13, color: '#6b7280', fontFamily: 'PlusJakartaSans_400Regular', paddingHorizontal: 16, marginBottom: 8 },
  grid: { paddingHorizontal: 16, paddingBottom: 140 },
  row: { gap: 16, marginBottom: 16 },
  card: {
    width: CARD, backgroundColor: 'white', borderRadius: 18, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 4,
  },
  cardImg: { aspectRatio: 3 / 4, backgroundColor: '#f3f4f6' },
  heartBtn: {
    position: 'absolute', top: 10, right: 10, backgroundColor: 'white',
    borderRadius: 20, padding: 7,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 3,
  },
  cardInfo: { padding: 10 },
  cardName: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#111827', marginBottom: 3 },
  cardCat: { fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
  empty: { alignItems: 'center', paddingVertical: 72, gap: 10 },
  emptyEmoji: { fontSize: 56 },
  emptyTitle: { fontSize: 16, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#6b7280' },
  emptySub: { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af' },
  fab: {
    position: 'absolute', bottom: 90, right: 20, borderRadius: 100,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 14, elevation: 10,
  },
  fabInner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, paddingVertical: 16 },
  fabTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  // Modals
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32,
    padding: 24, paddingBottom: 40,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  closeBtn: { padding: 8, borderRadius: 20, backgroundColor: '#f3f4f6' },
  camPreview: {
    aspectRatio: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: 'rgba(248,192,200,0.25)', borderStyle: 'dashed', gap: 10,
  },
  camTitle: { fontSize: 16, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  camSub: { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', textAlign: 'center', paddingHorizontal: 24 },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, borderRadius: 100, paddingVertical: 17,
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 5,
  },
  actionBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  tipsBox: { backgroundColor: '#f9fafb', borderRadius: 14, padding: 16, marginTop: 16 },
  tipsTitle: { fontSize: 13, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 10 },
  tip: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginBottom: 5 },
  detailImg: { aspectRatio: 3 / 4, backgroundColor: '#f3f4f6', borderRadius: 20, overflow: 'hidden', marginBottom: 24 },
  fieldLabel: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', marginBottom: 8 },
  editInput: {
    borderWidth: 2, borderColor: '#e5e7eb', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 15,
    color: '#111827', backgroundColor: '#f9fafb', fontFamily: 'PlusJakartaSans_400Regular',
  },
  catPicker: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  catOpt: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, backgroundColor: '#f3f4f6' },
  catOptTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  viewSubLabel: { fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginBottom: 4 },
  viewValue: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  viewValueSm: { fontSize: 15, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  cancelBtn: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6', borderRadius: 100, paddingVertical: 17, marginTop: 12 },
  cancelTxt: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 15 },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#fef2f2', borderRadius: 100, paddingVertical: 17, marginTop: 12 },
  deleteTxt: { color: '#dc2626', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 15 },
});

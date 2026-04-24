import { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  TextInput, Image, SafeAreaView, Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, Check, Sparkles } from 'lucide-react-native';

const { width } = Dimensions.get('window');

interface AddItemsPageProps {
  onNavigate: (page: string, data?: any) => void;
  addClothingItem: (item: {
    name: string; category: string; subCategory?: string;
    image: string; colors?: string[]; seasons?: string[];
    occasions?: string[]; notes?: string;
  }) => void;
  initialImageUri?: string;
}

const CATEGORIES = ['Tops', 'Bottoms', 'Dresses', 'Outerwear', 'Shoes', 'Accessories', 'Bags'];
const SUB: Record<string, string[]> = {
  Tops: ['T-Shirt', 'Blouse', 'Sweater', 'Tank Top', 'Shirt', 'Hoodie', 'Cardigan'],
  Bottoms: ['Jeans', 'Trousers', 'Skirt', 'Shorts', 'Leggings', 'Joggers'],
  Dresses: ['Maxi', 'Mini', 'Midi', 'Cocktail', 'Evening', 'Casual'],
  Outerwear: ['Jacket', 'Coat', 'Blazer', 'Vest', 'Parka', 'Trench'],
  Shoes: ['Sneakers', 'Heels', 'Flats', 'Boots', 'Sandals', 'Loafers'],
  Accessories: ['Jewelry', 'Scarf', 'Hat', 'Belt', 'Sunglasses', 'Watch'],
  Bags: ['Handbag', 'Backpack', 'Tote', 'Clutch', 'Crossbody', 'Shoulder Bag'],
};
const COLORS = [
  { name: 'Black', value: '#000000' }, { name: 'White', value: '#FFFFFF' },
  { name: 'Gray', value: '#9CA3AF' }, { name: 'Beige', value: '#D4C5B9' },
  { name: 'Brown', value: '#92705A' }, { name: 'Pink', value: '#f8c0c8' },
  { name: 'Red', value: '#EF4444' }, { name: 'Orange', value: '#F97316' },
  { name: 'Yellow', value: '#FBBF24' }, { name: 'Green', value: '#10B981' },
  { name: 'Blue', value: '#3B82F6' }, { name: 'Navy', value: '#1E3A8A' },
  { name: 'Purple', value: '#A855F7' }, { name: 'Lavender', value: '#C4B5FD' },
];
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const OCCASIONS = [
  'Work/Office', 'Casual', 'Date Night', 'Party', 'Formal',
  'Workout', 'Beach/Pool', 'Travel', 'Weekend', 'Brunch', 'Evening Out', 'Outdoor',
];

export function AddItemsPage({ onNavigate, addClothingItem, initialImageUri }: AddItemsPageProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [selColors, setSelColors] = useState<string[]>([]);
  const [selSeasons, setSelSeasons] = useState<string[]>([]);
  const [selOccasions, setSelOccasions] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [imageUri] = useState(initialImageUri || '');
  const [saved, setSaved] = useState(false);

  const toggle = (arr: string[], setArr: (v: string[]) => void, val: string) =>
    setArr(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);

  const handleSave = () => {
    if (!name.trim() || !category) return;
    addClothingItem({
      name: name.trim(), category, subCategory: subCategory || undefined,
      image: imageUri || 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=400',
      colors: selColors, seasons: selSeasons, occasions: selOccasions,
      notes: notes.trim() || undefined,
    });
    setSaved(true);
    setTimeout(() => onNavigate('home'), 1200);
  };

  const canSave = name.trim().length > 0 && category.length > 0;

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => onNavigate('home')} style={s.backBtn} hitSlop={8}>
            <ArrowLeft size={24} color="#374151" />
          </TouchableOpacity>
          <Text style={s.headerTitle}>Add Item</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* Image preview */}
          {imageUri ? (
            <View style={s.imgPreview}>
              <Image source={{ uri: imageUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            </View>
          ) : (
            <LinearGradient colors={['#fff0f4', '#e8f6fb']} style={[s.imgPreview, s.imgPlaceholder]}>
              <Sparkles size={40} color="#f8c0c8" />
              <Text style={s.imgPlaceholderTxt}>No photo selected</Text>
            </LinearGradient>
          )}

          {/* Name */}
          <View style={s.section}>
            <Text style={s.sectionLabel}>Item Name *</Text>
            <TextInput
              value={name} onChangeText={setName}
              placeholder="e.g. White Linen Blouse"
              placeholderTextColor="#9ca3af"
              style={s.input}
            />
          </View>

          {/* Category */}
          <View style={s.section}>
            <Text style={s.sectionLabel}>Category *</Text>
            <View style={s.chipRow}>
              {CATEGORIES.map(c => {
                const active = category === c;
                return (
                  <TouchableOpacity key={c} onPress={() => { setCategory(c); setSubCategory(''); }} activeOpacity={0.8}>
                    {active ? (
                      <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.chip}>
                        <Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{c}</Text>
                      </LinearGradient>
                    ) : (
                      <View style={s.chip}>
                        <Text style={s.chipTxt}>{c}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Sub-category */}
          {category && SUB[category] && (
            <View style={s.section}>
              <Text style={s.sectionLabel}>Type</Text>
              <View style={s.chipRow}>
                {SUB[category].map(sc => {
                  const active = subCategory === sc;
                  return (
                    <TouchableOpacity key={sc} onPress={() => setSubCategory(sc)} activeOpacity={0.8}>
                      {active ? (
                        <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.chip}>
                          <Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{sc}</Text>
                        </LinearGradient>
                      ) : (
                        <View style={s.chip}>
                          <Text style={s.chipTxt}>{sc}</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Colors */}
          <View style={s.section}>
            <Text style={s.sectionLabel}>Colors</Text>
            <View style={s.colorRow}>
              {COLORS.map(c => {
                const active = selColors.includes(c.name);
                return (
                  <TouchableOpacity key={c.name} onPress={() => toggle(selColors, setSelColors, c.name)} style={s.colorBtnWrap} activeOpacity={0.8}>
                    <View style={[
                      s.colorCircle,
                      { backgroundColor: c.value, borderColor: c.value === '#FFFFFF' ? '#e5e7eb' : c.value },
                      active && s.colorCircleActive,
                    ]}>
                      {active && <Check size={14} color={c.value === '#FFFFFF' || c.value === '#FBBF24' ? '#374151' : 'white'} strokeWidth={3} />}
                    </View>
                    <Text style={[s.colorLabel, active && { color: '#5c474a', fontFamily: 'PlusJakartaSans_600SemiBold' }]} numberOfLines={1}>{c.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Seasons */}
          <View style={s.section}>
            <Text style={s.sectionLabel}>Season</Text>
            <View style={s.chipRow}>
              {SEASONS.map(ss => {
                const active = selSeasons.includes(ss);
                return (
                  <TouchableOpacity key={ss} onPress={() => toggle(selSeasons, setSelSeasons, ss)} activeOpacity={0.8}>
                    {active ? (
                      <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.chip}>
                        <Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{ss}</Text>
                      </LinearGradient>
                    ) : (
                      <View style={s.chip}><Text style={s.chipTxt}>{ss}</Text></View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Occasions */}
          <View style={s.section}>
            <Text style={s.sectionLabel}>Occasion</Text>
            <View style={s.chipRow}>
              {OCCASIONS.map(oc => {
                const active = selOccasions.includes(oc);
                return (
                  <TouchableOpacity key={oc} onPress={() => toggle(selOccasions, setSelOccasions, oc)} activeOpacity={0.8}>
                    {active ? (
                      <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.chip}>
                        <Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{oc}</Text>
                      </LinearGradient>
                    ) : (
                      <View style={s.chip}><Text style={s.chipTxt}>{oc}</Text></View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Notes */}
          <View style={s.section}>
            <Text style={s.sectionLabel}>Notes (optional)</Text>
            <TextInput
              value={notes} onChangeText={setNotes}
              placeholder="Any extra details about this item…"
              placeholderTextColor="#9ca3af"
              multiline numberOfLines={3}
              style={[s.input, s.textarea]}
            />
          </View>

          {/* Save button */}
          <TouchableOpacity onPress={handleSave} disabled={!canSave || saved} activeOpacity={0.85} style={{ marginBottom: 48 }}>
            <LinearGradient
              colors={saved ? ['#10B981', '#10B981'] : canSave ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={s.saveBtn}
            >
              {saved ? (
                <><Check size={20} color="white" strokeWidth={3} /><Text style={s.saveBtnTxt}>Saved!</Text></>
              ) : (
                <Text style={[s.saveBtnTxt, !canSave && { color: '#9ca3af' }]}>Add to Wardrobe</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: {
    backgroundColor: 'white', flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },
  backBtn: { padding: 8, borderRadius: 10, backgroundColor: '#f3f4f6' },
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  scroll: { padding: 20, gap: 24 },
  imgPreview: { aspectRatio: 4 / 3, borderRadius: 20, overflow: 'hidden' },
  imgPlaceholder: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  imgPlaceholderTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium', color: '#9ca3af' },
  section: { gap: 10 },
  sectionLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151' },
  input: {
    borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 15, color: '#111827', backgroundColor: 'white',
    fontFamily: 'PlusJakartaSans_400Regular',
  },
  textarea: { height: 90, textAlignVertical: 'top' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100,
    backgroundColor: '#f3f4f6',
  },
  chipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  colorBtnWrap: { alignItems: 'center', gap: 5, width: (width - 40 - 84) / 7 },
  colorCircle: {
    width: 34, height: 34, borderRadius: 17, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  colorCircleActive: { borderWidth: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 },
  colorLabel: { fontSize: 9, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', textAlign: 'center' },
  saveBtn: {
    height: 56, borderRadius: 100, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6,
  },
  saveBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
});

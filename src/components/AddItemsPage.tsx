import { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  TextInput, Image, SafeAreaView, Dimensions, ActivityIndicator, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, Check, Sparkles, AlertCircle, RefreshCw, Trash2 } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { API_BASE_URL, uploadClothingImage } from '../services/api';
import { supabase } from '../services/supabase';
import { CATEGORIES, SUB_CATEGORIES, COLORS, OCCASIONS } from '../constants/wardrobe';
import type { ClothingItem } from '../../App';

const { width } = Dimensions.get('window');

interface AddItemsPageProps {
  onNavigate: (page: string, data?: any) => void;
  addClothingItem: (item: Omit<ClothingItem, 'id'>) => Promise<void>;
  updateClothingItem?: (item: ClothingItem) => Promise<void>;
  deleteClothingItem?: (id: string) => void;
  initialImageUri?: string;
  batchImageUris?: string[];
  editItem?: ClothingItem;
}

async function _authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user?.id || 'anonymous';
  const token  = data.session?.access_token || '';
  return {
    'x-user-id': userId,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function uploadAndAnalyzeBasic(imageUri: string): Promise<{
  item: Partial<ClothingItem>;
  visibilityOk: boolean;
  visibilityMessage: string;
  qualityIssues: string[];
}> {
  const headers = await _authHeaders();

  const formData = new FormData();
  (formData as any).append('file', {
    uri: imageUri,
    type: 'image/jpeg',
    name: 'clothing.jpg',
  } as any);

  const res = await fetch(`${API_BASE_URL}/scan/add-and-analyze`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Upload failed: ${text}`);
  }

  const data = await res.json();
  return {
    item: data.item ?? {},
    visibilityOk: data.visibilityOk ?? true,
    visibilityMessage: data.visibilityMessage ?? '',
    qualityIssues: data.quality?.issues ?? [],
  };
}

export function AddItemsPage({
  onNavigate,
  addClothingItem,
  updateClothingItem,
  deleteClothingItem,
  initialImageUri,
  batchImageUris,
  editItem,
}: AddItemsPageProps) {
  const isEdit = !!editItem;

  // Batch mode: queue of URIs to process one by one
  const [batchQueue, setBatchQueue] = useState<string[]>(
    batchImageUris && batchImageUris.length > 1 ? batchImageUris.slice(1) : []
  );
  const [batchIndex, setBatchIndex] = useState(0);
  const totalBatch = batchImageUris?.length ?? 1;
  const isBatch = totalBatch > 1;

  const [name, setName]           = useState(editItem?.name ?? '');
  const [category, setCategory]   = useState(editItem?.category ?? '');
  const [subCategory, setSubCategory] = useState(editItem?.subCategory ?? '');
  const [selColors, setSelColors] = useState<string[]>(editItem?.colors ?? []);
  const [selOccasions, setSelOccasions] = useState<string[]>(editItem?.occasions ?? []);
  const [notes, setNotes]         = useState(editItem?.notes ?? '');
  const [imageUri, setImageUri]   = useState(
    (batchImageUris && batchImageUris.length > 0 ? batchImageUris[0] : initialImageUri) || editItem?.image || ''
  );
  const [saved, setSaved]         = useState(false);
  const [saving, setSaving]       = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);
  const [visibilityWarning, setVisibilityWarning] = useState<string | null>(null);
  const [qualityIssues, setQualityIssues] = useState<string[]>([]);

  // Auto-analyze only for freshly picked local images
  useEffect(() => {
    if (!imageUri) return;
    if (imageUri.startsWith('data:') || imageUri.startsWith('http')) return;
    runAnalysis(imageUri);
  }, [imageUri]);

  const runAnalysis = async (uri: string) => {
    setDetecting(true);
    setDetectError(null);
    setVisibilityWarning(null);
    setQualityIssues([]);

    try {
      const result = await uploadAndAnalyzeBasic(uri);

      if (!result.visibilityOk && result.visibilityMessage) {
        setVisibilityWarning(result.visibilityMessage);
      }

      if (result.qualityIssues.length > 0) {
        setQualityIssues(result.qualityIssues);
      }

      const detected = result.item.category
        ? CATEGORIES.find(c => c.toLowerCase() === result.item.category!.toLowerCase())
        : undefined;

      if (!detected) {
        setDetectError("Couldn't detect clothing category. Please select one manually.");
      } else {
        setCategory(detected);
        setDetectError(null);
        if (result.item.name && !name) setName(result.item.name);
        if (result.item.colors?.length) {
          setSelColors(result.item.colors.filter(c => COLORS.some(col => col.name === c)));
        }
        if (result.item.subCategory) {
          const validSub = SUB_CATEGORIES[detected]?.includes(result.item.subCategory);
          if (validSub) setSubCategory(result.item.subCategory);
        }
      }
    } catch (err: any) {
      setDetectError(`Couldn't analyze the photo: ${err.message ?? 'Unknown error'}. Please select a category manually.`);
    } finally {
      setDetecting(false);
    }
  };

  const handleRetakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      const { status: galStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (galStatus !== 'granted') {
        Alert.alert('Permission needed', 'Please allow camera or photo library access.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.85, allowsEditing: true, aspect: [3, 4] });
      if (!res.canceled) {
        setImageUri(res.assets[0].uri);
      }
      return;
    }

    Alert.alert(
      'Update Photo',
      'Choose how to add the new photo',
      [
        {
          text: 'Take Photo',
          onPress: async () => {
            const res = await ImagePicker.launchCameraAsync({ quality: 0.85, allowsEditing: true, aspect: [3, 4] });
            if (!res.canceled) {
              setImageUri(res.assets[0].uri);
            }
          },
        },
        {
          text: 'Choose from Gallery',
          onPress: async () => {
            const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.85, allowsEditing: true, aspect: [3, 4] });
            if (!res.canceled) {
              setImageUri(res.assets[0].uri);
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  };

  const toggle = (arr: string[], setArr: (v: string[]) => void, val: string) =>
    setArr(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);

  const displayImageUri = imageUri;

  const handleSave = async () => {
    if (!name.trim() || !category) return;
    setSaving(true);
    setSaveError(null);

    try {
      // Skip upload if already a remote URL (edit mode with unchanged image)
      const imageUrl = imageUri && !imageUri.startsWith('http')
        ? await uploadClothingImage(imageUri)
        : imageUri;

      const itemData = {
        name: name.trim(),
        category,
        subCategory: subCategory || undefined,
        image: imageUrl || '',
        colors: selColors,
        occasions: selOccasions,
        notes: notes.trim() || undefined,
      };

      if (isEdit && editItem && updateClothingItem) {
        await updateClothingItem({ ...editItem, ...itemData });
      } else {
        await addClothingItem(itemData);
      }

      setSaved(true);

      if (isBatch && batchQueue.length > 0) {
        // Advance to next image in batch
        setTimeout(() => {
          const nextUri = batchQueue[0];
          const remaining = batchQueue.slice(1);
          setBatchIndex(i => i + 1);
          setBatchQueue(remaining);
          setImageUri(nextUri);
          // Reset form fields for next item
          setName('');
          setCategory('');
          setSubCategory('');
          setSelColors([]);
          setSelOccasions([]);
          setNotes('');
          setSaved(false);
          setSaveError(null);
          setDetectError(null);
          setVisibilityWarning(null);
          setQualityIssues([]);
        }, 800);
      } else {
        setTimeout(() => onNavigate('home'), 1200);
      }
    } catch (err: any) {
      setSaveError(`Failed to save: ${err.message ?? 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!editItem || !deleteClothingItem) return;
    Alert.alert(
      'Delete Item',
      `Remove "${editItem.name}" from your wardrobe?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteClothingItem(editItem.id);
            onNavigate('home');
          },
        },
      ],
    );
  };

  const canSave = name.trim().length > 0 && category.length > 0 && !saving;

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => onNavigate('home')} style={s.backBtn} hitSlop={8}>
            <ArrowLeft size={24} color="#374151" />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={s.headerTitle}>{isEdit ? 'Edit Item' : 'Add Item'}</Text>
            {isBatch && (
              <Text style={s.batchProgress}>{batchIndex + 1} of {totalBatch}</Text>
            )}
          </View>
          {isEdit && deleteClothingItem ? (
            <TouchableOpacity onPress={handleDelete} style={[s.backBtn, { backgroundColor: '#fee2e2' }]} hitSlop={8}>
              <Trash2 size={20} color="#ef4444" />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 40 }} />
          )}
        </View>

        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* Image preview */}
          {displayImageUri ? (
            <View style={s.imgPreview}>
              <Image source={{ uri: displayImageUri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
              <TouchableOpacity style={s.retakeBtn} onPress={handleRetakePhoto} activeOpacity={0.8}>
                <RefreshCw size={13} color="white" />
                <Text style={s.retakeBtnTxt}>Change Photo</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <LinearGradient colors={['#fff0f4', '#e8f6fb']} style={[s.imgPreview, s.imgPlaceholder]}>
              <Sparkles size={40} color="#f8c0c8" />
              <Text style={s.imgPlaceholderTxt}>No photo selected</Text>
            </LinearGradient>
          )}

          {/* Quality issues */}
          {qualityIssues.length > 0 && (
            <View style={[s.detectBanner, s.detectBannerWarning]}>
              <AlertCircle size={16} color="#f59e0b" />
              <Text style={[s.detectBannerTxt, { color: '#b45309' }]}>
                {qualityIssues[0]}
              </Text>
            </View>
          )}

          {/* Visibility warning with reupload prompt */}
          {!detecting && visibilityWarning && (
            <View style={[s.detectBanner, s.detectBannerError]}>
              <AlertCircle size={16} color="#ef4444" />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[s.detectBannerTxt, { color: '#ef4444' }]}>{visibilityWarning}</Text>
                <TouchableOpacity onPress={handleRetakePhoto} style={s.reuploadBtn} activeOpacity={0.85}>
                  <RefreshCw size={12} color="white" />
                  <Text style={s.reuploadBtnTxt}>Retake Photo</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Detection status */}
          {detecting && (
            <View style={s.detectBanner}>
              <ActivityIndicator size="small" color="#f8c0c8" />
              <Text style={s.detectBannerTxt}>Analyzing clothing…</Text>
            </View>
          )}
          {!detecting && detectError && (
            <View style={[s.detectBanner, s.detectBannerError]}>
              <AlertCircle size={16} color="#ef4444" />
              <Text style={[s.detectBannerTxt, { color: '#ef4444' }]}>{detectError}</Text>
            </View>
          )}
          {!detecting && !detectError && !visibilityWarning && category && displayImageUri ? (
            <View style={[s.detectBanner, s.detectBannerSuccess]}>
              <Check size={16} color="#10b981" strokeWidth={3} />
              <Text style={[s.detectBannerTxt, { color: '#10b981' }]}>
                Detected as <Text style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>{category}</Text>
                {subCategory ? ` · ${subCategory}` : ''} — you can change it below
              </Text>
            </View>
          ) : null}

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
          {category && SUB_CATEGORIES[category] && (
            <View style={s.section}>
              <Text style={s.sectionLabel}>Type</Text>
              <View style={s.chipRow}>
                {SUB_CATEGORIES[category].map(sc => {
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

          {/* Save error */}
          {saveError && (
            <View style={[s.detectBanner, s.detectBannerError]}>
              <AlertCircle size={16} color="#ef4444" />
              <Text style={[s.detectBannerTxt, { color: '#ef4444' }]}>{saveError}</Text>
            </View>
          )}

          {/* Save button */}
          <TouchableOpacity onPress={handleSave} disabled={!canSave || saved} activeOpacity={0.85} style={{ marginBottom: 48 }}>
            <LinearGradient
              colors={saved ? ['#10B981', '#10B981'] : canSave ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={s.saveBtn}
            >
              {saving ? (
                <><ActivityIndicator size="small" color="white" /><Text style={s.saveBtnTxt}>Saving…</Text></>
              ) : saved ? (
                <><Check size={20} color="white" strokeWidth={3} /><Text style={s.saveBtnTxt}>{isEdit ? 'Updated!' : isBatch && batchQueue.length > 0 ? 'Saved! Next →' : 'Saved!'}</Text></>
              ) : (
                <Text style={[s.saveBtnTxt, !canSave && { color: '#9ca3af' }]}>
                  {isEdit ? 'Save Changes' : isBatch && batchQueue.length > 0 ? `Add to Wardrobe · Next →` : 'Add to Wardrobe'}
                </Text>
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
  batchProgress: { fontSize: 11, fontFamily: 'PlusJakartaSans_500Medium', color: '#f8c0c8', marginTop: 2 },
  scroll: { padding: 20, gap: 24 },
  imgPreview: { aspectRatio: 3 / 4, borderRadius: 20, overflow: 'hidden', backgroundColor: '#f9fafb' },
  imgPlaceholder: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  imgPlaceholderTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium', color: '#9ca3af' },
  retakeBtn: {
    position: 'absolute', bottom: 10, right: 10,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 100,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  retakeBtnTxt: { fontSize: 10, fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white' },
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
  detectBanner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: '#f9fafb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11,
    borderWidth: 1, borderColor: '#e5e7eb',
  },
  detectBannerError: { backgroundColor: '#fff5f5', borderColor: '#fecaca' },
  detectBannerWarning: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  detectBannerSuccess: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  detectBannerTxt: { flex: 1, fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#6b7280' },
  reuploadBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#ef4444', borderRadius: 100,
    paddingHorizontal: 12, paddingVertical: 7, alignSelf: 'flex-start',
  },
  reuploadBtnTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
});

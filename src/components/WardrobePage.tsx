// src/components/WardrobePage.tsx
// Mix & Match Studio — server-side virtual try-on via /tryon/mix-and-match
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Modal, Pressable, SafeAreaView, Dimensions, Image,
  TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { Upload, Save, X, Calendar, Check, Sparkles, RefreshCw, Shirt, Camera } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import { getBodyPhoto, saveBodyPhoto } from '../services/storage';
import { mixAndMatch, saveOutfit, uploadCompositeImage } from '../services/api';
import type { ClothingItem } from '../../App';

const { width, height } = Dimensions.get('window');
const PHOTO_H = height * 0.52;
const CARD_W  = (width - 52) / 3;

const CATS = ['Tops', 'Bottoms', 'Dresses', 'Outerwear', 'Shoes', 'Bags', 'Accessories'] as const;
type Cat = typeof CATS[number];

type SlotKey = 'top' | 'bottom' | 'full' | 'outerwear' | 'shoes' | 'bag' | 'acc';
const CAT_SLOT: Record<Cat, SlotKey> = {
  Tops: 'top', Bottoms: 'bottom', Dresses: 'full',
  Outerwear: 'outerwear', Shoes: 'shoes', Bags: 'bag', Accessories: 'acc',
};

interface SelectedOutfit {
  top?: ClothingItem; bottom?: ClothingItem; full?: ClothingItem;
  outerwear?: ClothingItem; shoes?: ClothingItem; bag?: ClothingItem; acc?: ClothingItem;
}

interface WardrobePageProps {
  onNavigate: (page: string, data?: any) => void;
  clothingItems: ClothingItem[];
}

// ── Upload screen ─────────────────────────────────────────────
function UploadScreen({ onUpload }: { onUpload: (uri: string) => void }) {
  const [loading, setLoading] = useState(false);

  const pickFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow photo library access in your phone settings.');
      return;
    }
    setLoading(true);
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: false, quality: 0.9,
    });
    setLoading(false);
    if (!res.canceled) onUpload(res.assets[0].uri);
  };

  const takeWithCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow camera access in your phone settings.');
      return;
    }
    setLoading(true);
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'], allowsEditing: false, quality: 0.9,
    });
    setLoading(false);
    if (!res.canceled) onUpload(res.assets[0].uri);
  };

  return (
    <View style={u.root}>
      <LinearGradient colors={['#fff0f4', '#e8f6fb', '#ffffff']} style={StyleSheet.absoluteFill} />
      <View style={u.header}>
        <Text style={u.headerTitle}>Mix & Match Studio</Text>
      </View>

      <ScrollView contentContainerStyle={u.scroll} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#fde8ed', '#e0f3ff']} style={u.hero}>
          <View style={u.heroAvatarRow}>
            <Text style={{ fontSize: 44 }}>👗</Text>
            <View style={u.heroBigAvatar}>
              <Text style={{ fontSize: 70 }}>🧍‍♀️</Text>
            </View>
            <Text style={{ fontSize: 44 }}>👠</Text>
          </View>
          <Text style={u.heroTitle}>Your Virtual Fitting Room</Text>
          <Text style={u.heroSub}>Upload a full-body photo, then tap wardrobe items to try them on</Text>
        </LinearGradient>

        <View style={u.card}>
          <Text style={u.cardTitle}>How it works</Text>
          {[
            { n: '1', t: 'Upload a front-facing, full-body photo of yourself' },
            { n: '2', t: 'Browse your wardrobe items by category' },
            { n: '3', t: 'Tap any item to virtually try it on your photo' },
            { n: '4', t: 'Mix pieces and save your favourite looks' },
          ].map(step => (
            <View key={step.n} style={u.stepRow}>
              <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={u.stepBubble}>
                <Text style={u.stepN}>{step.n}</Text>
              </LinearGradient>
              <Text style={u.stepT}>{step.t}</Text>
            </View>
          ))}
        </View>

        <View style={u.tipsCard}>
          <Text style={u.cardTitle}>📸 Best photo tips</Text>
          {[
            'Face the camera, full body visible head to toe',
            'Stand against a plain, light-coloured wall',
            'Keep arms slightly away from your body',
            'Good lighting makes overlays look more natural',
          ].map(t => <Text key={t} style={u.tipT}>• {t}</Text>)}
        </View>

        {loading ? (
          <View style={[u.uploadBtn, { justifyContent: 'center' }]}>
            <ActivityIndicator color="white" />
          </View>
        ) : (
          <>
            <TouchableOpacity onPress={takeWithCamera} activeOpacity={0.85}>
              <LinearGradient
                colors={['#f8c0c8', '#a8d8ea']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={u.uploadBtn}
              >
                <Camera size={22} color="white" />
                <Text style={u.uploadTxt}>Take a Photo</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity onPress={pickFromGallery} activeOpacity={0.85}>
              <View style={u.uploadBtnOutline}>
                <Upload size={20} color="#f8c0c8" />
                <Text style={u.uploadTxtOutline}>Upload from Gallery</Text>
              </View>
            </TouchableOpacity>
          </>
        )}

        <Text style={u.privacyTxt}>🔒 Your photo stays on your device only</Text>
      </ScrollView>
    </View>
  );
}

// ── Main Studio ───────────────────────────────────────────────
export function WardrobePage({ onNavigate, clothingItems }: WardrobePageProps) {
  const [bodyPhoto, setBodyPhoto]           = useState<string | null>(null);
  const [photoLoading, setPhotoLoading]     = useState(true);
  const [selectedCat, setSelectedCat]       = useState<Cat>('Tops');
  const [outfit, setOutfit]                 = useState<SelectedOutfit>({});
  const [showSave, setShowSave]             = useState(false);
  const [showChangePhoto, setShowChangePhoto] = useState(false);
  const [outfitName, setOutfitName]         = useState('');
  const [saved, setSaved]                   = useState(false);

  // Try-on composite state
  const [compositeUri, setCompositeUri]     = useState<string | null>(null);
  const [tryingOn, setTryingOn]             = useState(false);
  const [tryOnError, setTryOnError]         = useState<string | null>(null);

  // Debounce try-on calls
  const tryOnTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    getBodyPhoto().then(uri => {
      if (uri) setBodyPhoto(uri);
      setPhotoLoading(false);
    });
  }, []);

  // Trigger server-side try-on whenever outfit selection changes
  useEffect(() => {
    const items = Object.values(outfit).filter(Boolean) as ClothingItem[];
    if (!bodyPhoto || items.length === 0) {
      setCompositeUri(null);
      return;
    }

    if (tryOnTimer.current) clearTimeout(tryOnTimer.current);
    tryOnTimer.current = setTimeout(async () => {
      setTryingOn(true);
      setTryOnError(null);
      try {
        const ids = items.map(i => i.id);
        const result = await mixAndMatch(bodyPhoto, ids);
        setCompositeUri(`data:${result.mimeType};base64,${result.compositeBase64}`);
      } catch (err: any) {
        setTryOnError('Try-on failed — showing original photo');
        setCompositeUri(null);
      } finally {
        setTryingOn(false);
      }
    }, 600); // debounce 600ms so rapid taps don't spam requests
  }, [outfit, bodyPhoto]);

  const uploadPhoto = useCallback((uri: string) => {
    setBodyPhoto(uri);
    saveBodyPhoto(uri);
    setOutfit({});
    setCompositeUri(null);
  }, []);

  if (photoLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff5f8' }}>
        <ActivityIndicator size="large" color="#f8c0c8" />
      </View>
    );
  }

  if (!bodyPhoto) {
    return (
      <View style={{ flex: 1 }}>
        <UploadScreen onUpload={uploadPhoto} />
        <BottomNavigation currentPage="wardrobe" onNavigate={onNavigate} />
      </View>
    );
  }

  const garments = clothingItems.filter(item => item.category === selectedCat);

  const selectItem = (item: ClothingItem) => {
    const slot = CAT_SLOT[item.category as Cat];
    if (!slot) return;
    setOutfit(prev => {
      if (prev[slot]?.id === item.id) {
        const next = { ...prev }; delete next[slot]; return next;
      }
      if (slot === 'full') return { ...prev, full: item, top: undefined, bottom: undefined };
      if (slot === 'top' || slot === 'bottom') return { ...prev, [slot]: item, full: undefined };
      return { ...prev, [slot]: item };
    });
  };

  const isSelected = (item: ClothingItem) => {
    const slot = CAT_SLOT[item.category as Cat];
    return slot ? outfit[slot]?.id === item.id : false;
  };

  const outfitItems = Object.values(outfit).filter(Boolean) as ClothingItem[];
  const count = outfitItems.length;

  const changePhoto = async (source: 'camera' | 'gallery') => {
    setShowChangePhoto(false);
    if (source === 'camera') {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') { Alert.alert('Permission needed', 'Allow camera access.'); return; }
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.9 });
      if (!res.canceled) uploadPhoto(res.assets[0].uri);
    } else {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') { Alert.alert('Permission needed', 'Allow photo library access.'); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.9 });
      if (!res.canceled) uploadPhoto(res.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!outfitName.trim()) return;
    try {
      // Upload composite image if we have one, otherwise skip
      let compositeImageUrl: string | undefined;
      if (compositeUri?.startsWith('data:')) {
        const [header, b64] = compositeUri.split(',');
        const mime = header.split(':')[1].split(';')[0];
        compositeImageUrl = await uploadCompositeImage(b64, mime);
      }
      await saveOutfit({
        name: outfitName.trim(),
        itemIds: outfitItems.map(i => i.id),
        occasion: undefined,
        compositeImageUrl,
      });
      setSaved(true);
      setTimeout(() => { setSaved(false); setShowSave(false); setOutfitName(''); }, 1600);
    } catch {
      Alert.alert('Save failed', 'Could not save the outfit. Please try again.');
    }
  };

  // Display: show composite if available, else show original body photo
  const displayUri = compositeUri ?? bodyPhoto;

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>

        {/* Header */}
        <View style={s.header}>
          <Text style={s.headerTitle}>Mix & Match</Text>
          <View style={s.headerBtns}>
            {count > 0 && (
              <TouchableOpacity onPress={() => { setOutfit({}); setCompositeUri(null); }} style={s.hBtn} hitSlop={8}>
                <X size={17} color="#6b7280" />
              </TouchableOpacity>
            )}
            {count > 0 && (
              <TouchableOpacity onPress={() => setShowSave(true)} style={[s.hBtn, { backgroundColor: '#f8c0c8' }]} hitSlop={8}>
                <Save size={17} color="white" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} stickyHeaderIndices={[1]}>

          {/* ── SECTION 1: Body photo / composite ── */}
          <View style={s.canvas}>
            <View style={[s.photoPanel, { height: PHOTO_H }]}>
              <Image
                source={{ uri: displayUri }}
                style={s.bodyPhoto}
                resizeMode="contain"
              />

              {/* Spinner while backend composites */}
              {tryingOn && (
                <View style={s.tryOnOverlay}>
                  <ActivityIndicator size="large" color="white" />
                  <Text style={s.tryOnTxt}>Trying on…</Text>
                </View>
              )}

              {/* Error hint */}
              {tryOnError && !tryingOn && (
                <View style={s.errorBanner}>
                  <Text style={s.errorBannerTxt}>{tryOnError}</Text>
                </View>
              )}

              {/* Change photo button */}
              <TouchableOpacity
                onPress={() => setShowChangePhoto(true)}
                style={s.changeBtn}
                activeOpacity={0.8}
              >
                <RefreshCw size={11} color="white" />
                <Text style={s.changeBtnTxt}>Change photo</Text>
              </TouchableOpacity>

              {count === 0 && (
                <View style={s.emptyHint}>
                  <Sparkles size={14} color="white" />
                  <Text style={s.emptyHintTxt}>Tap clothes below to try them on</Text>
                </View>
              )}

              {count > 0 && !tryingOn && (
                <View style={s.countBadge}>
                  <Text style={s.countBadgeTxt}>{count} piece{count !== 1 ? 's' : ''} on</Text>
                </View>
              )}
            </View>
          </View>

          {/* ── SECTION 2: Sticky category bar ── */}
          <View style={s.catBar}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.catContent}
              bounces={false}
            >
              {CATS.map(c => {
                const active = selectedCat === c;
                const hasItem = !!outfit[CAT_SLOT[c]];
                const catCount = clothingItems.filter(i => i.category === c).length;
                return (
                  <TouchableOpacity
                    key={c}
                    onPress={() => setSelectedCat(c)}
                    style={[s.catPill, active && s.catPillActive]}
                    activeOpacity={0.75}
                  >
                    {hasItem && <View style={s.catDot} />}
                    <Text style={[s.catPillTxt, active && s.catPillTxtActive]}>
                      {c === 'Accessories' ? 'Acc.' : c}
                    </Text>
                    {catCount > 0 && (
                      <View style={[s.catCount, active && s.catCountActive]}>
                        <Text style={[s.catCountTxt, active && s.catCountTxtActive]}>{catCount}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* ── SECTION 3: Clothing grid ── */}
          <View style={s.gridSection}>
            {garments.length === 0 ? (
              <View style={s.emptyGrid}>
                <Shirt size={36} color="#f8c0c8" />
                <Text style={s.emptyGridTitle}>No {selectedCat} yet</Text>
                <Text style={s.emptyGridSub}>Add items to your wardrobe first, then come back to mix & match!</Text>
                <TouchableOpacity onPress={() => onNavigate('scan')} activeOpacity={0.85}>
                  <LinearGradient
                    colors={['#f8c0c8', '#a8d8ea']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    style={s.addItemsBtn}
                  >
                    <Text style={s.addItemsBtnTxt}>+ Add clothes</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={s.grid}>
                {garments.map(item => {
                  const sel = isSelected(item);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      onPress={() => selectItem(item)}
                      style={[s.garmentCard, sel && s.garmentCardSel]}
                      activeOpacity={0.82}
                    >
                      <View style={s.garmentImgWrap}>
                        <Image
                          source={{ uri: item.image }}
                          style={s.garmentImg}
                          resizeMode="cover"
                        />
                        {sel && (
                          <View style={s.selOverlay}>
                            <View style={s.selCheck}>
                              <Check size={13} color="white" strokeWidth={3} />
                            </View>
                            <View style={s.selBadge}>
                              <Text style={s.selBadgeTxt}>ON</Text>
                            </View>
                          </View>
                        )}
                      </View>
                      <View style={s.garmentFooter}>
                        <Text style={[s.garmentName, sel && s.garmentNameSel]} numberOfLines={2}>
                          {item.name}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          <View style={{ height: 160 }} />
        </ScrollView>

        {/* ── Bottom action bar ── */}
        {count > 0 && (
          <View style={s.bottomBar}>
            <TouchableOpacity
              onPress={() => onNavigate('calendar', { outfitName: outfitName || 'My Outfit' })}
              style={s.calBtn}
              activeOpacity={0.8}
            >
              <Calendar size={18} color="#a8d8ea" />
              <Text style={s.calBtnTxt}>Schedule</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setShowSave(true)} activeOpacity={0.85} style={{ flex: 1 }}>
              <LinearGradient
                colors={['#f8c0c8', '#a8d8ea']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={s.saveBtn}
              >
                <Save size={18} color="white" />
                <Text style={s.saveBtnTxt}>Save Look  ·  {count} piece{count !== 1 ? 's' : ''}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        <BottomNavigation currentPage="wardrobe" onNavigate={onNavigate} />

        {/* ── Save outfit modal ── */}
        <Modal visible={showSave} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowSave(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.handle} />
              <Text style={s.sheetTitle}>Save This Look ✨</Text>
              <Text style={s.sheetSub}>Give this outfit a name to remember it by</Text>

              <TextInput
                value={outfitName}
                onChangeText={setOutfitName}
                placeholder="e.g. Monday Vibes, Date Night…"
                placeholderTextColor="#9ca3af"
                style={s.nameInput}
                autoFocus
              />

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.previewRow}>
                {outfitItems.map(item => (
                  <View key={item.id} style={s.previewCard}>
                    <Image source={{ uri: item.image }} style={s.previewCardImg} resizeMode="cover" />
                    <Text style={s.previewCardName} numberOfLines={2}>{item.name}</Text>
                  </View>
                ))}
              </ScrollView>

              <TouchableOpacity onPress={handleSave} disabled={!outfitName.trim() || saved} activeOpacity={0.85}>
                <LinearGradient
                  colors={saved ? ['#10B981', '#10B981'] : outfitName.trim() ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={s.saveBtn}
                >
                  {saved
                    ? <><Check size={18} color="white" strokeWidth={3} /><Text style={s.saveBtnTxt}>Saved!</Text></>
                    : <Text style={[s.saveBtnTxt, !outfitName.trim() && { color: '#9ca3af' }]}>Save Outfit</Text>
                  }
                </LinearGradient>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>

        {/* ── Change photo modal ── */}
        <Modal visible={showChangePhoto} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowChangePhoto(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.handle} />
              <Text style={s.sheetTitle}>Change Your Photo</Text>
              <Text style={s.sheetSub}>Choose a new full-body photo to try clothes on.</Text>

              <View style={s.currentPhotoRow}>
                <Image source={{ uri: bodyPhoto }} style={s.currentPhotoThumb} resizeMode="cover" />
                <View style={{ flex: 1 }}>
                  <Text style={s.currentPhotoLabel}>Current photo</Text>
                  <Text style={s.currentPhotoHint}>Selecting a new photo will reset your outfit</Text>
                </View>
              </View>

              <TouchableOpacity onPress={() => changePhoto('camera')} activeOpacity={0.85} style={{ marginBottom: 12 }}>
                <LinearGradient
                  colors={['#f8c0c8', '#a8d8ea']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={s.saveBtn}
                >
                  <Camera size={20} color="white" />
                  <Text style={s.saveBtnTxt}>Take New Photo</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => changePhoto('gallery')} activeOpacity={0.85}>
                <View style={s.outlineBtn}>
                  <Upload size={20} color="#a8d8ea" />
                  <Text style={s.outlineBtnTxt}>Choose from Gallery</Text>
                </View>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>

      </SafeAreaView>
    </View>
  );
}

// ── Upload screen styles ──────────────────────────────────────
const u = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff5f8' },
  header: {
    backgroundColor: 'white', paddingHorizontal: 16, paddingVertical: 16,
    alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  scroll: { padding: 20, gap: 16, paddingBottom: 60 },
  hero: { borderRadius: 24, padding: 28, alignItems: 'center', gap: 12 },
  heroAvatarRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 20, marginBottom: 8 },
  heroBigAvatar: {
    width: 110, height: 110, borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center', justifyContent: 'center',
  },
  heroTitle: { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a', textAlign: 'center' },
  heroSub: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', textAlign: 'center' },
  card: {
    backgroundColor: 'white', borderRadius: 20, padding: 18, gap: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3,
  },
  cardTitle: { fontSize: 15, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 4 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBubble: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  stepN: { fontSize: 13, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  stepT: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#374151', flex: 1 },
  tipsCard: { backgroundColor: '#f9fafb', borderRadius: 20, padding: 18, gap: 8, borderWidth: 1, borderColor: '#f3f4f6' },
  tipT: { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
  uploadBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, borderRadius: 100, paddingVertical: 18,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
  },
  uploadBtnOutline: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, borderRadius: 100, paddingVertical: 17,
    borderWidth: 1.5, borderColor: '#f8c0c8', backgroundColor: 'white',
  },
  uploadTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
  uploadTxtOutline: { color: '#f8c0c8', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  privacyTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', textAlign: 'center' },
});

// ── Studio styles ─────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1 },
  header: {
    backgroundColor: 'white', flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },
  headerTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  headerBtns: { flexDirection: 'row', gap: 8 },
  hBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' },

  canvas: {
    margin: 14, borderRadius: 24, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 12, elevation: 8,
    backgroundColor: '#111',
  },
  photoPanel: { position: 'relative' },
  bodyPhoto: { width: '100%', height: '100%' },

  tryOnOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  tryOnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },

  errorBanner: {
    position: 'absolute', top: 10, left: 10, right: 10,
    backgroundColor: 'rgba(239,68,68,0.85)', borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  errorBannerTxt: { color: 'white', fontSize: 11, fontFamily: 'PlusJakartaSans_500Medium', textAlign: 'center' },

  changeBtn: {
    position: 'absolute', bottom: 10, left: 10,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 100,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  changeBtnTxt: { fontSize: 10, fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white' },

  emptyHint: {
    position: 'absolute', bottom: 10, right: 10,
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(248,192,200,0.85)', borderRadius: 100,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  emptyHintTxt: { fontSize: 10, fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white' },

  countBadge: {
    position: 'absolute', bottom: 10, right: 10,
    backgroundColor: 'rgba(248,192,200,0.9)', borderRadius: 100,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  countBadgeTxt: { fontSize: 11, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },

  catBar: {
    backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#f3f4f6', paddingVertical: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 3,
  },
  catContent: { paddingHorizontal: 14, gap: 8, alignItems: 'center' },
  catPill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100,
    backgroundColor: '#f3f4f6', flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  catPillActive: {
    backgroundColor: '#f8c0c8',
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.4, shadowRadius: 6, elevation: 4,
  },
  catPillTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  catPillTxtActive: { fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  catDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#10B981' },
  catCount: {
    minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#e5e7eb',
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
  },
  catCountActive: { backgroundColor: 'rgba(255,255,255,0.35)' },
  catCountTxt: { fontSize: 10, fontFamily: 'PlusJakartaSans_700Bold', color: '#6b7280' },
  catCountTxtActive: { color: 'white' },

  gridSection: { paddingHorizontal: 14, paddingTop: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  garmentCard: {
    width: CARD_W, backgroundColor: 'white', borderRadius: 16, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 3,
    borderWidth: 2.5, borderColor: 'transparent',
  },
  garmentCardSel: {
    borderColor: '#f8c0c8',
    shadowColor: '#f8c0c8', shadowOpacity: 0.5, shadowRadius: 10, elevation: 8,
    transform: [{ scale: 1.03 }],
  },
  garmentImgWrap: { aspectRatio: 1, position: 'relative' },
  garmentImg: { width: '100%', height: '100%' },
  selOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(248,192,200,0.18)',
    alignItems: 'flex-end', justifyContent: 'flex-start', padding: 5,
  },
  selCheck: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: '#f8c0c8',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, elevation: 4,
  },
  selBadge: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#f8c0c8', paddingVertical: 4, alignItems: 'center',
  },
  selBadgeTxt: { fontSize: 10, fontFamily: 'PlusJakartaSans_700Bold', color: 'white', letterSpacing: 1 },
  garmentFooter: { padding: 7 },
  garmentName: { fontSize: 10, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  garmentNameSel: { fontFamily: 'PlusJakartaSans_700Bold', color: '#f8c0c8' },

  emptyGrid: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20, gap: 12 },
  emptyGridTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: '#374151' },
  emptyGridSub: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', textAlign: 'center', lineHeight: 20 },
  addItemsBtn: {
    paddingHorizontal: 24, paddingVertical: 13, borderRadius: 100, marginTop: 4,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 5,
  },
  addItemsBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },

  bottomBar: {
    position: 'absolute', bottom: 72, left: 0, right: 0,
    flexDirection: 'row', gap: 10,
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: 'white', borderTopWidth: 1, borderTopColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: -3 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 10,
  },
  calBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 14,
    borderRadius: 100, borderWidth: 1.5, borderColor: '#a8d8ea',
  },
  calBtnTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#a8d8ea' },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 100, paddingVertical: 16,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 5,
  },
  saveBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 44 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 6 },
  sheetSub: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginBottom: 18 },
  nameInput: {
    borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 15,
    color: '#111827', backgroundColor: '#f9fafb',
    fontFamily: 'PlusJakartaSans_400Regular', marginBottom: 16,
  },
  previewRow: { gap: 10, marginBottom: 20 },
  previewCard: { width: 78, borderRadius: 12, overflow: 'hidden', backgroundColor: '#f3f4f6' },
  previewCardImg: { width: 78, height: 78 },
  previewCardName: { fontSize: 10, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', padding: 6, textAlign: 'center' },

  currentPhotoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: '#f9fafb', borderRadius: 14, padding: 14, marginBottom: 20,
  },
  currentPhotoThumb: { width: 54, height: 76, borderRadius: 10 },
  currentPhotoLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151' },
  currentPhotoHint: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginTop: 3 },

  outlineBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 100, paddingVertical: 16,
    borderWidth: 1.5, borderColor: '#a8d8ea', backgroundColor: 'white',
  },
  outlineBtnTxt: { color: '#a8d8ea', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
});

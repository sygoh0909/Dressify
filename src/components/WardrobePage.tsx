// src/components/WardrobePage.tsx
// Mix & Match Studio
// Layout: body photo + clothing images overlaid in zones
// No crop on upload, gallery only
import { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Modal, Pressable, SafeAreaView, Dimensions, Image,
  TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { Upload, Save, X, Calendar, Check, Sparkles, RefreshCw } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import { getBodyPhoto, saveBodyPhoto } from '../services/storage';

const { width, height } = Dimensions.get('window');
const PHOTO_H = height * 0.42;
const CARD_W  = (width - 52) / 3;

// ── Types ─────────────────────────────────────────────────────
interface GarmentItem {
  id: number;
  name: string;
  category: 'Tops' | 'Bottoms' | 'Dresses' | 'Shoes' | 'Bags' | 'Accessories';
  image: string;
}

const GARMENTS: GarmentItem[] = [
  // Tops
  { id:1,  category:'Tops',        name:'White Linen Blouse',  image:'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=400' },
  { id:2,  category:'Tops',        name:'Cozy Knit Sweater',   image:'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=400' },
  { id:3,  category:'Tops',        name:'Leather Jacket',      image:'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400' },
  { id:4,  category:'Tops',        name:'Floral Crop Top',     image:'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=400' },
  { id:5,  category:'Tops',        name:'Classic Blazer',      image:'https://images.unsplash.com/photo-1591085686350-798c0f9faa7f?w=400' },
  { id:6,  category:'Tops',        name:'Striped Shirt',       image:'https://images.unsplash.com/photo-1603252109303-2751441dd157?w=400' },
  // Bottoms
  { id:7,  category:'Bottoms',     name:'Blue Denim Jeans',    image:'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400' },
  { id:8,  category:'Bottoms',     name:'Flowy Mini Skirt',    image:'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=400' },
  { id:9,  category:'Bottoms',     name:'Wide-Leg Trousers',   image:'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=400' },
  { id:10, category:'Bottoms',     name:'Pleated Midi Skirt',  image:'https://images.unsplash.com/photo-1577900232427-18219b9166a0?w=400' },
  { id:11, category:'Bottoms',     name:'Cargo Pants',         image:'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=400' },
  // Dresses
  { id:12, category:'Dresses',     name:'Floral Sundress',     image:'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=400' },
  { id:13, category:'Dresses',     name:'Little Black Dress',  image:'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400' },
  { id:14, category:'Dresses',     name:'Wrap Maxi Dress',     image:'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=400' },
  { id:15, category:'Dresses',     name:'Slip Dress',          image:'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=400' },
  // Shoes
  { id:16, category:'Shoes',       name:'White Sneakers',      image:'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400' },
  { id:17, category:'Shoes',       name:'Strappy Heels',       image:'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400' },
  { id:18, category:'Shoes',       name:'Ankle Boots',         image:'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?w=400' },
  { id:19, category:'Shoes',       name:'Loafers',             image:'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=400' },
  // Bags
  { id:20, category:'Bags',        name:'Pink Mini Bag',       image:'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400' },
  { id:21, category:'Bags',        name:'Leather Tote',        image:'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400' },
  { id:22, category:'Bags',        name:'Crossbody Bag',       image:'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=400' },
  // Accessories
  { id:23, category:'Accessories', name:'Pearl Necklace',      image:'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=400' },
  { id:24, category:'Accessories', name:'Silk Scarf',          image:'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=400' },
  { id:25, category:'Accessories', name:'Sunglasses',          image:'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=400' },
];

const CATS = ['Tops','Bottoms','Dresses','Shoes','Bags','Accessories'] as const;
type Cat = typeof CATS[number];

type SlotKey = 'top'|'bottom'|'full'|'shoes'|'bag'|'acc';
const CAT_SLOT: Record<Cat,SlotKey> = {
  Tops:'top', Bottoms:'bottom', Dresses:'full',
  Shoes:'shoes', Bags:'bag', Accessories:'acc',
};

interface Outfit {
  top?:GarmentItem; bottom?:GarmentItem; full?:GarmentItem;
  shoes?:GarmentItem; bag?:GarmentItem; acc?:GarmentItem;
}

// ── Upload screen ─────────────────────────────────────────────
function UploadScreen({ onUpload }: { onUpload:(uri:string)=>void }) {
  const [loading, setLoading] = useState(false);

  const pick = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow photo library access in your phone settings.');
      return;
    }
    setLoading(true);
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,   // no crop — use photo as-is
      quality: 0.9,
    });
    setLoading(false);
    if (!res.canceled) {
      onUpload(res.assets[0].uri);
      saveBodyPhoto(res.assets[0].uri);
    }
  };

  return (
    <View style={u.root}>
      <LinearGradient colors={['#fff0f4','#e8f6fb','#ffffff']} style={StyleSheet.absoluteFill} />
      <View style={u.header}>
        <Text style={u.headerTitle}>Mix & Match Studio</Text>
      </View>

      <ScrollView contentContainerStyle={u.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <LinearGradient colors={['#fde8ed','#e0f3ff']} style={u.hero}>
          <View style={u.heroAvatarRow}>
            <Text style={{fontSize:44}}>👗</Text>
            <View style={u.heroBigAvatar}>
              <Text style={{fontSize:70}}>🧍‍♀️</Text>
            </View>
            <Text style={{fontSize:44}}>👠</Text>
          </View>
          <Text style={u.heroTitle}>Your Virtual Fitting Room</Text>
          <Text style={u.heroSub}>Upload a full-body photo, then tap clothes to style your look</Text>
        </LinearGradient>

        {/* How it works */}
        <View style={u.card}>
          <Text style={u.cardTitle}>How it works</Text>
          {[
            {n:'1', t:'Upload a front-facing, full-body photo'},
            {n:'2', t:'Browse clothing items by category'},
            {n:'3', t:'Tap any item — it instantly shows on your look'},
            {n:'4', t:'Save your favourite outfit combinations'},
          ].map(step => (
            <View key={step.n} style={u.stepRow}>
              <LinearGradient colors={['#f8c0c8','#a8d8ea']} style={u.stepBubble}>
                <Text style={u.stepN}>{step.n}</Text>
              </LinearGradient>
              <Text style={u.stepT}>{step.t}</Text>
            </View>
          ))}
        </View>

        {/* Photo tips */}
        <View style={u.tipsCard}>
          <Text style={u.cardTitle}>📸 Best photo tips</Text>
          {[
            'Face the camera directly, full body visible head to toe',
            'Stand against a plain, light-coloured wall',
            'Good natural lighting makes overlays look cleaner',
            'Arms slightly away from body works best',
          ].map(t => <Text key={t} style={u.tipT}>• {t}</Text>)}
        </View>

        {/* Upload button */}
        <TouchableOpacity onPress={pick} disabled={loading} activeOpacity={0.85}>
          <LinearGradient
            colors={['#f8c0c8','#a8d8ea']}
            start={{x:0,y:0}} end={{x:1,y:0}}
            style={u.uploadBtn}
          >
            {loading
              ? <ActivityIndicator color="white" />
              : <><Upload size={22} color="white" /><Text style={u.uploadTxt}>Upload My Photo from Gallery</Text></>}
          </LinearGradient>
        </TouchableOpacity>

        <Text style={u.privacyTxt}>🔒 Your photo stays on your device only</Text>
      </ScrollView>
    </View>
  );
}

// ── Main Studio ───────────────────────────────────────────────
export function WardrobePage({ onNavigate }: WardrobePageProps) {
  const [bodyPhoto, setBodyPhoto]   = useState<string|null>(null);
  const [photoLoading, setPhotoLoading] = useState(true);

  // Load saved body photo from storage on mount
  useEffect(() => {
    getBodyPhoto().then(uri => {
      if (uri) setBodyPhoto(uri);
      setPhotoLoading(false);
    });
  }, []);
  const [selectedCat, setSelectedCat] = useState<Cat>('Tops');
  const [outfit, setOutfit]         = useState<Outfit>({});
  const [showSave, setShowSave]     = useState(false);
  const [showChangePhoto, setShowChangePhoto] = useState(false);
  const [outfitName, setOutfitName] = useState('');
  const [saved, setSaved]           = useState(false);

  if (photoLoading) {
    return (
      <View style={{flex:1, alignItems:'center', justifyContent:'center', backgroundColor:'#fff5f8'}}>
        <ActivityIndicator size="large" color="#f8c0c8" />
      </View>
    );
  }

  if (!bodyPhoto) {
    return (
      <View style={{flex:1}}>
        <UploadScreen onUpload={(uri) => { setBodyPhoto(uri); saveBodyPhoto(uri); }} />
        <BottomNavigation currentPage="wardrobe" onNavigate={onNavigate} />
      </View>
    );
  }

  const garments = GARMENTS.filter(g => g.category === selectedCat);

  const selectItem = (item: GarmentItem) => {
    const slot = CAT_SLOT[item.category];
    setOutfit(prev => {
      if (prev[slot]?.id === item.id) {
        // Deselect
        const next = { ...prev };
        delete next[slot];
        return next;
      }
      if (slot === 'full')   return { ...prev, full: item, top: undefined, bottom: undefined };
      if (slot === 'top' || slot === 'bottom') return { ...prev, [slot]: item, full: undefined };
      return { ...prev, [slot]: item };
    });
  };

  const isSelected = (item: GarmentItem) =>
    outfit[CAT_SLOT[item.category]]?.id === item.id;

  const outfitItems = Object.values(outfit).filter(Boolean) as GarmentItem[];
  const count = outfitItems.length;

  const changePhoto = async () => {
    setShowChangePhoto(false);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission needed', 'Allow photo library access.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: false, quality: 0.9,
    });
    if (!res.canceled) {
      const uri = res.assets[0].uri;
      setBodyPhoto(uri);
      saveBodyPhoto(uri);
      setOutfit({});
    }
  };

  const handleSave = () => {
    if (!outfitName.trim()) return;
    setSaved(true);
    setTimeout(() => { setSaved(false); setShowSave(false); setOutfitName(''); }, 1600);
  };

  // Which items are currently active
  const topItem    = outfit.full ?? outfit.top;
  const bottomItem = outfit.full ? null : outfit.bottom;
  const shoesItem  = outfit.shoes;
  const bagItem    = outfit.bag;
  const accItem    = outfit.acc;

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8','#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{flex:1}}>

        {/* Header */}
        <View style={s.header}>
          <Text style={s.headerTitle}>Mix & Match</Text>
          <View style={s.headerBtns}>
            {count > 0 && (
              <TouchableOpacity onPress={() => setOutfit({})} style={s.hBtn} hitSlop={8}>
                <X size={17} color="#6b7280" />
              </TouchableOpacity>
            )}
            {count > 0 && (
              <TouchableOpacity onPress={() => setShowSave(true)} style={[s.hBtn, {backgroundColor:'#f8c0c8'}]} hitSlop={8}>
                <Save size={17} color="white" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} stickyHeaderIndices={[1]}>

          {/* ── SECTION 1: Canvas — body photo + clothing overlay ── */}
          <View style={s.canvas}>

            {/* ── Body photo as background ── */}
            <View style={s.photoContainer}>
              <Image source={{uri:bodyPhoto}} style={s.bodyPhoto} resizeMode="contain" />

              {/*
               * HOW CLOTHING OVERLAY WORKS:
               * We position clothing images at fixed zones on top of the body photo.
               * - Top zone:    upper 45% of the photo
               * - Bottom zone: 40–80% of the photo
               * - Shoes zone:  bottom 20%
               * Each clothing image is shown with 85% opacity so the body photo
               * shows through slightly, giving a "wearing" effect.
               *
               * This is not AR / AI compositing — it's a visual layering trick
               * that works well when the body photo is a full frontal shot.
               */}

              {/* TOP / DRESS clothing overlay */}
              {topItem && (
                <View style={s.overlayTop} pointerEvents="none">
                  <Image
                    source={{uri: topItem.image}}
                    style={s.overlayImgTop}
                    resizeMode="contain"
                  />
                </View>
              )}

              {/* BOTTOM clothing overlay — hidden when a dress is selected */}
              {bottomItem && !outfit.full && (
                <View style={s.overlayBottom} pointerEvents="none">
                  <Image
                    source={{uri: bottomItem.image}}
                    style={s.overlayImgBottom}
                    resizeMode="contain"
                  />
                </View>
              )}

              {/* SHOES overlay */}
              {shoesItem && (
                <View style={s.overlayShoes} pointerEvents="none">
                  <Image
                    source={{uri: shoesItem.image}}
                    style={s.overlayImgShoes}
                    resizeMode="contain"
                  />
                </View>
              )}

              {/* BAG — shown to the right */}
              {bagItem && (
                <View style={s.overlayBag} pointerEvents="none">
                  <Image
                    source={{uri: bagItem.image}}
                    style={s.overlayImgBag}
                    resizeMode="contain"
                  />
                </View>
              )}

              {/* ACC — shown to the left */}
              {accItem && (
                <View style={s.overlayAcc} pointerEvents="none">
                  <Image
                    source={{uri: accItem.image}}
                    style={s.overlayImgAcc}
                    resizeMode="contain"
                  />
                </View>
              )}

              {/* Change photo button */}
              <TouchableOpacity
                onPress={() => setShowChangePhoto(true)}
                style={s.changeBtn}
                activeOpacity={0.8}
              >
                <RefreshCw size={13} color="white" />
                <Text style={s.changeBtnTxt}>Change Photo</Text>
              </TouchableOpacity>

              {/* Empty state */}
              {count === 0 && (
                <View style={s.canvasHint}>
                  <Sparkles size={15} color="rgba(255,255,255,0.9)" />
                  <Text style={s.canvasHintTxt}>Select clothes below to style your look</Text>
                </View>
              )}
            </View>

            {/* Selected items strip */}
            {count > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={s.outfitStrip}
                contentContainerStyle={s.outfitStripContent}
              >
                {outfitItems.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => selectItem(item)}
                    style={s.outfitPill}
                    activeOpacity={0.8}
                  >
                    <Image source={{uri:item.image}} style={s.outfitPillImg} />
                    <Text style={s.outfitPillName} numberOfLines={1}>{item.name}</Text>
                    <View style={s.pillRemove}><X size={9} color="white" /></View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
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
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* ── SECTION 3: Clothing grid ── */}
          <View style={s.gridSection}>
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
                        source={{uri:item.image}}
                        style={s.garmentImg}
                        resizeMode="cover"
                      />
                      {sel && (
                        <View style={s.selOverlay}>
                          <View style={s.selCheck}>
                            <Check size={13} color="white" strokeWidth={3} />
                          </View>
                          <View style={s.selBadge}>
                            <Text style={s.selBadgeTxt}>WEARING</Text>
                          </View>
                        </View>
                      )}
                    </View>
                    <View style={s.garmentFooter}>
                      <Text
                        style={[s.garmentName, sel && s.garmentNameSel]}
                        numberOfLines={2}
                      >
                        {item.name}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={{height: 160}} />
        </ScrollView>

        {/* ── Bottom action bar ── */}
        {count > 0 && (
          <View style={s.bottomBar}>
            <TouchableOpacity
              onPress={() => onNavigate('calendar', {outfitName: outfitName || 'My Outfit'})}
              style={s.calBtn}
              activeOpacity={0.8}
            >
              <Calendar size={18} color="#a8d8ea" />
              <Text style={s.calBtnTxt}>Schedule</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setShowSave(true)}
              activeOpacity={0.85}
              style={{flex:1}}
            >
              <LinearGradient
                colors={['#f8c0c8','#a8d8ea']}
                start={{x:0,y:0}} end={{x:1,y:0}}
                style={s.saveBtn}
              >
                <Save size={18} color="white" />
                <Text style={s.saveBtnTxt}>Save Outfit  ·  {count} piece{count!==1?'s':''}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        <BottomNavigation currentPage="wardrobe" onNavigate={onNavigate} />

        {/* ── Save modal ── */}
        <Modal visible={showSave} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={()=>setShowSave(false)}>
            <Pressable style={s.sheet} onPress={()=>{}}>
              <View style={s.handle} />
              <Text style={s.sheetTitle}>Save Outfit ✨</Text>
              <Text style={s.sheetSub}>Give this look a name</Text>

              <TextInput
                value={outfitName}
                onChangeText={setOutfitName}
                placeholder="e.g. Monday Vibes, Date Night…"
                placeholderTextColor="#9ca3af"
                style={s.nameInput}
                autoFocus
              />

              {/* Preview row */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.previewRow}>
                {outfitItems.map(item => (
                  <View key={item.id} style={s.previewCard}>
                    <Image source={{uri:item.image}} style={s.previewCardImg} resizeMode="cover" />
                    <Text style={s.previewCardName} numberOfLines={2}>{item.name}</Text>
                  </View>
                ))}
              </ScrollView>

              <TouchableOpacity
                onPress={handleSave}
                disabled={!outfitName.trim() || saved}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={saved?['#10B981','#10B981']:outfitName.trim()?['#f8c0c8','#a8d8ea']:['#e5e7eb','#e5e7eb']}
                  start={{x:0,y:0}} end={{x:1,y:0}}
                  style={s.saveBtn}
                >
                  {saved
                    ? <><Check size={18} color="white" strokeWidth={3}/><Text style={s.saveBtnTxt}>Saved!</Text></>
                    : <Text style={[s.saveBtnTxt, !outfitName.trim()&&{color:'#9ca3af'}]}>Save Outfit</Text>}
                </LinearGradient>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>

        {/* ── Change photo modal ── */}
        <Modal visible={showChangePhoto} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={()=>setShowChangePhoto(false)}>
            <Pressable style={s.sheet} onPress={()=>{}}>
              <View style={s.handle} />
              <Text style={s.sheetTitle}>Change Your Photo</Text>
              <Text style={s.sheetSub}>Upload a new full-body photo from your gallery. No crop required.</Text>

              <View style={s.currentPhotoRow}>
                <Image source={{uri:bodyPhoto}} style={s.currentPhotoThumb} resizeMode="cover" />
                <View style={{flex:1}}>
                  <Text style={s.currentPhotoLabel}>Current photo</Text>
                  <Text style={s.currentPhotoHint}>Selecting a new photo will reset your outfit</Text>
                </View>
              </View>

              <TouchableOpacity onPress={changePhoto} activeOpacity={0.85}>
                <LinearGradient
                  colors={['#f8c0c8','#a8d8ea']}
                  start={{x:0,y:0}} end={{x:1,y:0}}
                  style={s.saveBtn}
                >
                  <Upload size={20} color="white" />
                  <Text style={s.saveBtnTxt}>Choose New Photo</Text>
                </LinearGradient>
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
  root: { flex:1, backgroundColor:'#fff5f8' },
  header: {
    backgroundColor:'white', paddingHorizontal:16, paddingVertical:16,
    alignItems:'center', borderBottomWidth:1, borderBottomColor:'#f3f4f6',
  },
  headerTitle: { fontSize:20, fontFamily:'PlusJakartaSans_700Bold', color:'#111827' },
  scroll: { padding:20, gap:20, paddingBottom:60 },
  hero: { borderRadius:24, padding:28, alignItems:'center', gap:12 },
  heroAvatarRow: { flexDirection:'row', alignItems:'flex-end', gap:20, marginBottom:8 },
  heroBigAvatar: {
    width:110, height:110, borderRadius:28,
    backgroundColor:'rgba(255,255,255,0.6)',
    alignItems:'center', justifyContent:'center',
  },
  heroTitle: { fontSize:22, fontFamily:'PlusJakartaSans_700Bold', color:'#5c474a', textAlign:'center' },
  heroSub: { fontSize:14, fontFamily:'PlusJakartaSans_400Regular', color:'#8b7b7e', textAlign:'center' },
  card: {
    backgroundColor:'white', borderRadius:20, padding:18, gap:14,
    shadowColor:'#000', shadowOffset:{width:0,height:2}, shadowOpacity:0.05, shadowRadius:8, elevation:3,
  },
  cardTitle: { fontSize:15, fontFamily:'PlusJakartaSans_700Bold', color:'#111827', marginBottom:4 },
  stepRow: { flexDirection:'row', alignItems:'center', gap:12 },
  stepBubble: { width:28, height:28, borderRadius:14, alignItems:'center', justifyContent:'center', flexShrink:0 },
  stepN: { fontSize:13, fontFamily:'PlusJakartaSans_700Bold', color:'white' },
  stepT: { fontSize:14, fontFamily:'PlusJakartaSans_400Regular', color:'#374151', flex:1 },
  tipsCard: { backgroundColor:'#f9fafb', borderRadius:20, padding:18, gap:8, borderWidth:1, borderColor:'#f3f4f6' },
  tipT: { fontSize:13, fontFamily:'PlusJakartaSans_400Regular', color:'#6b7280' },
  uploadBtn: {
    flexDirection:'row', alignItems:'center', justifyContent:'center',
    gap:10, borderRadius:100, paddingVertical:18,
    shadowColor:'#f8c0c8', shadowOffset:{width:0,height:6}, shadowOpacity:0.4, shadowRadius:12, elevation:8,
  },
  uploadTxt: { color:'white', fontFamily:'PlusJakartaSans_700Bold', fontSize:16 },
  privacyTxt: { fontSize:12, fontFamily:'PlusJakartaSans_400Regular', color:'#9ca3af', textAlign:'center' },
});

// ── Studio styles ─────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex:1 },
  header: {
    backgroundColor:'white', flexDirection:'row', alignItems:'center',
    justifyContent:'space-between', paddingHorizontal:16, paddingVertical:14,
    borderBottomWidth:1, borderBottomColor:'#f3f4f6',
    shadowColor:'#000', shadowOffset:{width:0,height:2}, shadowOpacity:0.04, shadowRadius:4, elevation:2,
  },
  headerTitle: { fontSize:18, fontFamily:'PlusJakartaSans_700Bold', color:'#111827' },
  headerBtns: { flexDirection:'row', gap:8 },
  hBtn: { width:36, height:36, borderRadius:10, backgroundColor:'#f3f4f6', alignItems:'center', justifyContent:'center' },

  // Canvas
  canvas: {
    margin:14, borderRadius:24, overflow:'hidden', backgroundColor:'#f9fafb',
    shadowColor:'#000', shadowOffset:{width:0,height:4}, shadowOpacity:0.1, shadowRadius:12, elevation:6,
  },
  photoContainer: { height: PHOTO_H, position:'relative', backgroundColor:'#e5e7eb' },
  bodyPhoto: { width:'100%', height:'100%' },

  // Clothing overlays — absolute positioned on top of body photo
  // Opacity is 1.0 so the selected garment is fully visible (especially for bg-removed PNGs)
  overlayTop: {
    position:'absolute',
    top: '8%',
    left: '10%',
    right: '10%',
    height: '40%',
    alignItems:'center',
    justifyContent:'center',
  },
  overlayImgTop: {
    width:'100%', height:'100%',
    opacity: 1,
  },
  overlayBottom: {
    position:'absolute',
    top: '46%',
    left: '12%',
    right: '12%',
    height: '34%',
    alignItems:'center',
    justifyContent:'center',
  },
  overlayImgBottom: { width:'100%', height:'100%', opacity:1 },
  overlayShoes: {
    position:'absolute',
    bottom: '2%',
    left: '18%',
    right: '18%',
    height: '16%',
    alignItems:'center',
    justifyContent:'center',
  },
  overlayImgShoes: { width:'100%', height:'100%', opacity:1 },
  overlayBag: {
    position:'absolute',
    top: '28%',
    right: '1%',
    width: '24%',
    height: '24%',
  },
  overlayImgBag: { width:'100%', height:'100%', opacity:1 },
  overlayAcc: {
    position:'absolute',
    top: '6%',
    left: '2%',
    width: '22%',
    height: '18%',
  },
  overlayImgAcc: { width:'100%', height:'100%', opacity:1 },

  changeBtn: {
    position:'absolute', top:10, right:10,
    flexDirection:'row', alignItems:'center', gap:5,
    backgroundColor:'rgba(0,0,0,0.42)', borderRadius:100,
    paddingHorizontal:12, paddingVertical:7,
  },
  changeBtnTxt: { fontSize:12, fontFamily:'PlusJakartaSans_600SemiBold', color:'white' },
  canvasHint: {
    position:'absolute', bottom:14, left:0, right:0,
    flexDirection:'row', alignItems:'center', justifyContent:'center', gap:6,
  },
  canvasHintTxt: {
    fontSize:12, fontFamily:'PlusJakartaSans_500Medium', color:'rgba(255,255,255,0.92)',
    backgroundColor:'rgba(0,0,0,0.32)', paddingHorizontal:12, paddingVertical:6, borderRadius:100,
  },

  // Outfit pills strip
  outfitStrip: { backgroundColor:'rgba(248,192,200,0.08)' },
  outfitStripContent: { paddingHorizontal:12, paddingVertical:10, gap:8, alignItems:'center' },
  outfitPill: {
    flexDirection:'row', alignItems:'center', gap:7,
    backgroundColor:'white', borderRadius:100,
    paddingLeft:4, paddingRight:10, paddingVertical:4,
    borderWidth:1.5, borderColor:'#f8c0c8',
    shadowColor:'#f8c0c8', shadowOffset:{width:0,height:2}, shadowOpacity:0.2, shadowRadius:4, elevation:2,
  },
  outfitPillImg: { width:30, height:30, borderRadius:15 },
  outfitPillName: { fontSize:11, fontFamily:'PlusJakartaSans_600SemiBold', color:'#374151', maxWidth:80 },
  pillRemove: { width:16, height:16, borderRadius:8, backgroundColor:'#f8c0c8', alignItems:'center', justifyContent:'center' },

  // Category bar
  catBar: {
    backgroundColor:'white', borderBottomWidth:1, borderBottomColor:'#f3f4f6',
    paddingVertical:10,
    shadowColor:'#000', shadowOffset:{width:0,height:2}, shadowOpacity:0.04, shadowRadius:4, elevation:3,
  },
  catContent: { paddingHorizontal:14, gap:8, alignItems:'center' },
  catPill: {
    paddingHorizontal:16, paddingVertical:9, borderRadius:100,
    backgroundColor:'#f3f4f6', flexDirection:'row', alignItems:'center', gap:5,
  },
  catPillActive: {
    backgroundColor:'#f8c0c8',
    shadowColor:'#f8c0c8', shadowOffset:{width:0,height:3}, shadowOpacity:0.4, shadowRadius:6, elevation:4,
  },
  catPillTxt: { fontSize:13, fontFamily:'PlusJakartaSans_500Medium', color:'#374151' },
  catPillTxtActive: { fontFamily:'PlusJakartaSans_700Bold', color:'white' },
  catDot: { width:8, height:8, borderRadius:4, backgroundColor:'#10B981', marginRight:2 },

  // Grid
  gridSection: { paddingHorizontal:14, paddingTop:14 },
  grid: { flexDirection:'row', flexWrap:'wrap', gap:10 },
  garmentCard: {
    width:CARD_W, backgroundColor:'white', borderRadius:16, overflow:'hidden',
    shadowColor:'#000', shadowOffset:{width:0,height:2}, shadowOpacity:0.07, shadowRadius:6, elevation:3,
    borderWidth:2.5, borderColor:'transparent',
  },
  garmentCardSel: {
    borderColor:'#f8c0c8',
    shadowColor:'#f8c0c8', shadowOpacity:0.5, shadowRadius:10, elevation:8,
    transform:[{scale:1.03}],
  },
  garmentImgWrap: { aspectRatio:1, position:'relative' },
  garmentImg: { width:'100%', height:'100%' },
  selOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor:'rgba(248,192,200,0.18)',
    alignItems:'flex-end', justifyContent:'flex-start', padding:5,
  },
  selCheck: {
    width:26, height:26, borderRadius:13, backgroundColor:'#f8c0c8',
    alignItems:'center', justifyContent:'center',
    shadowColor:'#f8c0c8', shadowOffset:{width:0,height:2}, shadowOpacity:0.5, shadowRadius:4, elevation:4,
  },
  // "ON" badge that appears at the bottom of the selected card
  selBadge: {
    position:'absolute', bottom:0, left:0, right:0,
    backgroundColor:'#f8c0c8',
    paddingVertical:4, alignItems:'center', justifyContent:'center',
  },
  selBadgeTxt: { fontSize:10, fontFamily:'PlusJakartaSans_700Bold', color:'white', letterSpacing:1 },
  garmentFooter: { padding:7 },
  garmentName: { fontSize:10, fontFamily:'PlusJakartaSans_500Medium', color:'#374151' },
  garmentNameSel: { fontFamily:'PlusJakartaSans_700Bold', color:'#f8c0c8' },

  // Bottom bar
  bottomBar: {
    position:'absolute', bottom:72, left:0, right:0,
    flexDirection:'row', gap:10,
    paddingHorizontal:16, paddingVertical:12,
    backgroundColor:'white', borderTopWidth:1, borderTopColor:'#f3f4f6',
    shadowColor:'#000', shadowOffset:{width:0,height:-3}, shadowOpacity:0.06, shadowRadius:8, elevation:10,
  },
  calBtn: {
    flexDirection:'row', alignItems:'center', gap:6,
    paddingHorizontal:14, paddingVertical:14,
    borderRadius:100, borderWidth:1.5, borderColor:'#a8d8ea',
  },
  calBtnTxt: { fontSize:13, fontFamily:'PlusJakartaSans_600SemiBold', color:'#a8d8ea' },
  saveBtn: {
    flexDirection:'row', alignItems:'center', justifyContent:'center',
    gap:8, borderRadius:100, paddingVertical:16,
    shadowColor:'#f8c0c8', shadowOffset:{width:0,height:4}, shadowOpacity:0.35, shadowRadius:8, elevation:5,
  },
  saveBtnTxt: { color:'white', fontFamily:'PlusJakartaSans_700Bold', fontSize:15 },

  // Modals
  overlay: { flex:1, backgroundColor:'rgba(0,0,0,0.45)', justifyContent:'flex-end' },
  sheet: { backgroundColor:'white', borderTopLeftRadius:32, borderTopRightRadius:32, padding:24, paddingBottom:44 },
  handle: { width:40, height:4, borderRadius:2, backgroundColor:'#e5e7eb', alignSelf:'center', marginBottom:20 },
  sheetTitle: { fontSize:22, fontFamily:'PlusJakartaSans_700Bold', color:'#111827', marginBottom:6 },
  sheetSub: { fontSize:14, fontFamily:'PlusJakartaSans_400Regular', color:'#6b7280', marginBottom:18 },
  nameInput: {
    borderWidth:1.5, borderColor:'#e5e7eb', borderRadius:12,
    paddingHorizontal:14, paddingVertical:13, fontSize:15,
    color:'#111827', backgroundColor:'#f9fafb',
    fontFamily:'PlusJakartaSans_400Regular', marginBottom:16,
  },
  previewRow: { gap:10, marginBottom:20 },
  previewCard: { width:78, borderRadius:12, overflow:'hidden', backgroundColor:'#f3f4f6' },
  previewCardImg: { width:78, height:78 },
  previewCardName: {
    fontSize:10, fontFamily:'PlusJakartaSans_500Medium',
    color:'#374151', padding:6, textAlign:'center',
  },
  currentPhotoRow: {
    flexDirection:'row', alignItems:'center', gap:14,
    backgroundColor:'#f9fafb', borderRadius:14, padding:14, marginBottom:20,
  },
  currentPhotoThumb: { width:54, height:76, borderRadius:10 },
  currentPhotoLabel: { fontSize:14, fontFamily:'PlusJakartaSans_600SemiBold', color:'#374151' },
  currentPhotoHint: { fontSize:12, fontFamily:'PlusJakartaSans_400Regular', color:'#9ca3af', marginTop:3 },
});

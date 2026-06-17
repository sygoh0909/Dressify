// ─────────────────────────────────────────────────
// ScanPage.tsx — pixel-perfect React Native version
// ─────────────────────────────────────────────────
import { View, Text, TouchableOpacity, StyleSheet, Platform, StatusBar } from 'react-native';
import { crossAlert } from '../services/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, Camera, Upload, Images } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import * as ImagePicker from 'expo-image-picker';

interface ScanPageProps { onNavigate: (page: string, data?: any) => void; }

export function ScanPage({ onNavigate }: ScanPageProps) {
  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { crossAlert('Permission needed', 'Camera permission is required'); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.85 });
    if (!result.canceled) onNavigate('add-items', { imageUri: result.assets[0].uri });
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.85 });
    if (!result.canceled) onNavigate('add-items', { imageUri: result.assets[0].uri });
  };

  const pickMultipleImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { crossAlert('Permission needed', 'Photo library permission is required'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      quality: 0.85,
      allowsMultipleSelection: true,
      selectionLimit: 20,
    });
    if (!result.canceled && result.assets.length > 0) {
      const uris = result.assets.map(a => a.uri);
      if (uris.length === 1) {
        onNavigate('add-items', { imageUri: uris[0] });
      } else {
        onNavigate('add-items', { batchImageUris: uris });
      }
    }
  };

  return (
    <View style={sc.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={sc.header}>
          <TouchableOpacity onPress={() => onNavigate('home')} style={sc.backBtn} hitSlop={8}>
            <ArrowLeft size={20} color="#374151" />
          </TouchableOpacity>
          <Text style={sc.headerTitle}>Scan Item</Text>
          <View style={{ width: 36, height: 36 }} />
        </View>

        <View style={sc.body}>
          <LinearGradient colors={['#fff0f4', '#e8f6fb']} style={sc.preview}>
            <Camera size={64} color="#f8c0c8" />
            <Text style={sc.previewTitle}>Capture Your Item</Text>
            <Text style={sc.previewSub}>Take a photo of your clothing item to add it to your wardrobe</Text>
          </LinearGradient>

          <TouchableOpacity onPress={takePhoto} activeOpacity={0.85} style={{ marginTop: 24 }}>
            <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={sc.btn}>
              <Camera size={22} color="white" />
              <Text style={sc.btnTxt}>Take Photo</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity onPress={pickImage} activeOpacity={0.85} style={{ marginTop: 12 }}>
            <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={sc.btn}>
              <Upload size={22} color="white" />
              <Text style={sc.btnTxt}>Upload from Gallery</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity onPress={pickMultipleImages} activeOpacity={0.85} style={{ marginTop: 12 }}>
            <View style={sc.batchBtn}>
              <Images size={22} color="#f8c0c8" />
              <Text style={sc.batchBtnTxt}>Batch Upload (Multiple Photos)</Text>
            </View>
          </TouchableOpacity>

          <View style={sc.tips}>
            <Text style={sc.tipsTitle}>Tips for Best Results</Text>
            {['Use good lighting', 'Center the item in frame', 'Use a plain background', 'Select multiple photos for batch upload'].map(t => (
              <Text key={t} style={sc.tip}>• {t}</Text>
            ))}
          </View>
        </View>

        <BottomNavigation currentPage="scan" onNavigate={onNavigate} />
      </SafeAreaView>
    </View>
  );
}

const sc = StyleSheet.create({
  root: { flex: 1 },
  header: { backgroundColor: 'white', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  body: { flex: 1, padding: 24, paddingBottom: 100 },
  preview: { aspectRatio: 1, borderRadius: 24, alignItems: 'center', justifyContent: 'center', gap: 12, borderWidth: 2, borderColor: 'rgba(248,192,200,0.25)', borderStyle: 'dashed' },
  previewTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  previewSub: { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', textAlign: 'center', paddingHorizontal: 28 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 100, paddingVertical: 17, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 5 },
  btnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  tips: { backgroundColor: '#f9fafb', borderRadius: 14, padding: 16, marginTop: 20 },
  tipsTitle: { fontSize: 13, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 10 },
  tip: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginBottom: 5 },
  batchBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, borderRadius: 100, paddingVertical: 17,
    borderWidth: 1.5, borderColor: '#f8c0c8', backgroundColor: 'white',
  },
  batchBtnTxt: { color: '#f8c0c8', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
});

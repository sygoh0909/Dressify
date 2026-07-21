import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, useWindowDimensions, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Sparkles } from 'lucide-react-native';
import { saveUserPreferences } from '../services/api';

interface StylePreferencesScreenProps {
  onComplete: () => void;
}

const styleOptions = [
  { id: 'casual', name: 'Casual', emoji: '👕', description: 'Relaxed & comfortable everyday wear' },
  { id: 'formal', name: 'Formal', emoji: '👔', description: 'Professional & polished looks' },
  { id: 'minimalist', name: 'Minimalist', emoji: '⚪', description: 'Clean lines & simple elegance' },
  { id: 'streetwear', name: 'Streetwear', emoji: '🎨', description: 'Urban & trendy styles' },
  { id: 'romantic', name: 'Romantic', emoji: '💐', description: 'Soft, feminine & dreamy' },
  { id: 'sporty', name: 'Sporty', emoji: '⚡', description: 'Athletic & active lifestyle' },
];

const colorOptions = [
  { id: 'neutrals', name: 'Neutrals', colors: ['#f5f5dc', '#d2b48c', '#8b7355', '#2f2f2f'] },
  { id: 'pastels', name: 'Pastels', colors: ['#ffd1dc', '#b4e7ce', '#c7ceea', '#ffe4b5'] },
  { id: 'jewel-tones', name: 'Jewel Tones', colors: ['#50c878', '#702963', '#0f52ba', '#e0115f'] },
  { id: 'earth-tones', name: 'Earth Tones', colors: ['#8b4513', '#cd853f', '#556b2f', '#a0522d'] },
  { id: 'monochrome', name: 'Monochrome', colors: ['#000000', '#ffffff', '#808080', '#d3d3d3'] },
  { id: 'bright', name: 'Bright & Bold', colors: ['#ff1493', '#ffa500', '#00ff00', '#00bfff'] },
];

export function StylePreferencesScreen({ onComplete }: StylePreferencesScreenProps) {
  const { width } = useWindowDimensions();
  const CARD_W = (width - 48 - 12) / 2;
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [step, setStep] = useState<1 | 2>(1);
  const [saving, setSaving] = useState(false);

  const toggleStyle = (id: string) =>
    setSelectedStyles(p => p.includes(id) ? p.filter(s => s !== id) : [...p, id]);

  const toggleColor = (id: string) =>
    setSelectedColors(p => p.includes(id) ? p.filter(c => c !== id) : [...p, id]);

  const canContinue = step === 1 ? selectedStyles.length > 0 : selectedColors.length > 0;

  const handleFinish = async () => {
    setSaving(true);
    try {
      await saveUserPreferences({ styles: selectedStyles, colors: selectedColors });
    } catch {}
    setSaving(false);
    onComplete();
  };

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>

        {/* Progress bar */}
        <View style={s.progressWrap}>
          <View style={s.progressBg}>
            <LinearGradient
              colors={['#f8c0c8', '#a8d8ea']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={[s.progressFill, { width: step === 1 ? '50%' : '100%' }]}
            />
          </View>
          <Text style={s.progressTxt}>Step {step} of 2</Text>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={s.headerArea}>
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.iconBox}>
              <Sparkles size={28} color="white" />
            </LinearGradient>
            <Text style={s.title}>
              {step === 1 ? 'What\'s your style?' : 'Your colour palette?'}
            </Text>
            <Text style={s.subtitle}>
              {step === 1
                ? 'Pick all that speak to you — we\'ll personalise your recommendations'
                : 'Choose the colour families you love most'}
            </Text>
          </View>

          {step === 1 ? (
            /* Style grid */
            <View style={s.styleGrid}>
              {styleOptions.map(opt => {
                const active = selectedStyles.includes(opt.id);
                return (
                  <TouchableOpacity key={opt.id} onPress={() => toggleStyle(opt.id)} style={[s.styleCardWrap, { width: CARD_W }]} activeOpacity={0.85}>
                    {active ? (
                      <LinearGradient colors={['#fde8ed', '#e8f5fb']} style={[s.styleCard, s.styleCardActive]}>
                        <Text style={s.styleEmoji}>{opt.emoji}</Text>
                        <Text style={[s.styleName, { color: '#5c474a' }]}>{opt.name}</Text>
                        <Text style={[s.styleDesc, { color: '#8b7b7e' }]} numberOfLines={2}>{opt.description}</Text>
                        <View style={s.checkCircle}>
                          <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={s.checkCircleInner}>
                            <Check size={12} color="white" strokeWidth={3} />
                          </LinearGradient>
                        </View>
                      </LinearGradient>
                    ) : (
                      <View style={s.styleCard}>
                        <Text style={s.styleEmoji}>{opt.emoji}</Text>
                        <Text style={s.styleName}>{opt.name}</Text>
                        <Text style={s.styleDesc} numberOfLines={2}>{opt.description}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            /* Colour grid */
            <View style={s.colorGrid}>
              {colorOptions.map(opt => {
                const active = selectedColors.includes(opt.id);
                return (
                  <TouchableOpacity key={opt.id} onPress={() => toggleColor(opt.id)} style={[s.colorCardWrap, { width: CARD_W }]} activeOpacity={0.85}>
                    <View style={[s.colorCard, active && s.colorCardActive]}>
                      {/* colour swatches */}
                      <View style={s.swatchRow}>
                        {opt.colors.map((c, i) => (
                          <View key={i} style={[s.swatch, { backgroundColor: c, borderWidth: c === '#ffffff' ? 1 : 0, borderColor: '#e5e7eb' }]} />
                        ))}
                      </View>
                      <Text style={[s.colorName, active && { color: '#5c474a', fontFamily: 'PlusJakartaSans_700Bold' }]}>{opt.name}</Text>
                      {active && (
                        <View style={s.colorCheck}>
                          <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={s.colorCheckInner}>
                            <Check size={11} color="white" strokeWidth={3} />
                          </LinearGradient>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={{ height: 160 }} />
        </ScrollView>

        {/* Bottom CTA */}
        <View style={s.bottomBar}>
          <View style={s.ctaRow}>
            {step === 2 && (
              <TouchableOpacity onPress={() => setStep(1)} style={s.backBtn}>
                <Text style={s.backBtnTxt}>← Back</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={() => step === 1 ? setStep(2) : handleFinish()}
              disabled={!canContinue || saving}
              style={{ flex: 1 }}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={canContinue ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={s.ctaBtn}
              >
                {saving ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={[s.ctaBtnTxt, !canContinue && { color: '#9ca3af' }]}>
                    {step === 1 ? 'Continue →' : 'Start My Style Journey'}
                  </Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={onComplete} style={s.skipBtn} activeOpacity={0.7}>
            <Text style={s.skipBtnTxt}>Skip for now</Text>
          </TouchableOpacity>
        </View>

      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  progressWrap: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8, gap: 6 },
  progressBg: { height: 6, backgroundColor: '#f3f4f6', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  progressTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium', color: '#9ca3af' },
  scroll: { paddingHorizontal: 16 },
  headerArea: { alignItems: 'center', paddingTop: 24, paddingBottom: 28, gap: 14 },
  iconBox: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  title: { fontSize: 26, fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a', textAlign: 'center' },
  subtitle: { fontSize: 15, fontFamily: 'PlusJakartaSans_400Regular', color: '#8b7b7e', textAlign: 'center', paddingHorizontal: 20 },
  styleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  styleCardWrap: {},
  styleCard: {
    padding: 14, borderRadius: 16, backgroundColor: 'white', height: 130, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
    borderWidth: 2, borderColor: 'transparent',
  },
  styleCardActive: { borderColor: '#f8c0c8' },
  styleEmoji: { fontSize: 28, marginBottom: 6 },
  styleName: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14, color: '#374151', marginBottom: 4 },
  styleDesc: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, color: '#9ca3af', lineHeight: 16 },
  checkCircle: { position: 'absolute', top: 10, right: 10 },
  checkCircleInner: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  colorCardWrap: {},
  colorCard: {
    padding: 14, borderRadius: 16, backgroundColor: 'white', position: 'relative',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
    borderWidth: 2, borderColor: 'transparent',
  },
  colorCardActive: { borderColor: '#f8c0c8' },
  swatchRow: { flexDirection: 'row', gap: 5, marginBottom: 10 },
  swatch: { width: 22, height: 22, borderRadius: 11 },
  colorName: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13, color: '#374151' },
  colorCheck: { position: 'absolute', top: 10, right: 10 },
  colorCheckInner: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    alignItems: 'center', gap: 10,
    backgroundColor: 'white', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 36,
    borderTopWidth: 1, borderTopColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: -3 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 10,
  },
  ctaRow: { flexDirection: 'row', gap: 12, width: '100%' },
  backBtn: { paddingHorizontal: 20, justifyContent: 'center' },
  backBtnTxt: { fontFamily: 'PlusJakartaSans_600SemiBold', color: '#5c474a', fontSize: 15, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  ctaBtn: { height: 56, borderRadius: 100, alignItems: 'center', justifyContent: 'center', shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6 },
  ctaBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  skipBtn: { paddingVertical: 4 },
  skipBtnTxt: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14, color: '#9ca3af' },
});

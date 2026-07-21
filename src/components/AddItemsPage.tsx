import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  TextInput, ActivityIndicator, FlatList, Platform, StatusBar, useWindowDimensions,
} from 'react-native';
import { crossAlert } from '../services/alert';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, Check, Sparkles, AlertCircle, RefreshCw, Trash2, ChevronDown, ChevronUp, RotateCw } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { API_BASE_URL, uploadClothingImage, removeBgFromUrl } from '../services/api';
import { rotateImageUri } from '../services/rotateImage';
import { supabase } from '../services/supabase';
import { CATEGORIES, SUB_CATEGORIES, COLORS, OUTFIT_OCCASIONS } from '../constants/wardrobe';
import type { ClothingItem } from '../../App';


interface AddItemsPageProps {
  onNavigate: (page: string, data?: any) => void;
  addClothingItem: (item: Omit<ClothingItem, 'id'>) => Promise<void>;
  updateClothingItem?: (item: ClothingItem) => Promise<void>;
  deleteClothingItem?: (id: string) => void;
  initialImageUri?: string;
  batchImageUris?: string[];
  editItem?: ClothingItem;
}

// ── Shared helpers ─────────────────────────────────────────────

async function _authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user?.id || 'anonymous';
  const token  = data.session?.access_token || '';
  return {
    'x-user-id': userId,
    'ngrok-skip-browser-warning': '1',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function analyzeImage(imageUri: string, retries = 3): Promise<{
  item: Partial<ClothingItem>;
  visibilityOk: boolean;
  visibilityMessage: string;
  qualityIssues: string[];
  processedUri?: string;
}> {
  const headers = await _authHeaders();
  const formData = new FormData();
  if (Platform.OS === 'web') {
    const blob = await fetch(imageUri).then(r => r.blob());
    formData.append('file', blob, 'clothing.jpg');
  } else {
    const ext = imageUri.split('.').pop()?.toLowerCase() ?? 'jpg';
    const mimeType = ext === 'heic' || ext === 'heif' ? 'image/heic' : 'image/jpeg';
    const fileName = `clothing.${ext === 'heic' || ext === 'heif' ? 'heic' : 'jpg'}`;
    (formData as any).append('file', { uri: imageUri, type: mimeType, name: fileName } as any);
  }

  // Mobile (Android/iOS) gets a longer timeout — fetch over LAN is slower than browser
  const timeoutMs = Platform.OS === 'web' ? 90000 : 150000;
  let lastError: any;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(`${API_BASE_URL}/scan/add-and-analyze`, {
        method: 'POST', headers, body: formData, signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`Upload failed: ${await res.text()}`);
      const data = await res.json();
      const processedUri = data.processedImageBase64
        ? `data:${data.mimeType || 'image/png'};base64,${data.processedImageBase64}`
        : undefined;
      return {
        item: data.item ?? {},
        visibilityOk: data.visibilityOk ?? true,
        visibilityMessage: data.visibilityMessage ?? '',
        qualityIssues: data.quality?.issues ?? [],
        processedUri,
      };
    } catch (err: any) {
      lastError = err;
      if (attempt < retries) await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  throw lastError;
}

// ── Batch mode ─────────────────────────────────────────────────

interface BatchDraft {
  uri: string;
  processedUri?: string;
  name: string;
  category: string;
  subCategory: string;
  colors: string[];
  occasions: string[];
  styles: string[];
  status: 'analyzing' | 'ready' | 'error' | 'saved';
  error?: string;
  expanded: boolean;
  skip: boolean;
}

function BatchCard({
  draft,
  index,
  total,
  onChange,
  onToggleSkip,
}: {
  draft: BatchDraft;
  index: number;
  total: number;
  onChange: (patch: Partial<BatchDraft>) => void;
  onToggleSkip: () => void;
}) {
  const { width } = useWindowDimensions();
  const toggle = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val];

  const statusColor = draft.status === 'saved' ? '#10B981'
    : draft.status === 'error' ? '#ef4444'
    : draft.status === 'analyzing' ? '#f8c0c8'
    : '#374151';

  return (
    <View style={[bc.card, draft.skip && bc.cardSkipped]}>
      {/* Card header row */}
      <View style={bc.cardHeader}>
        <View style={bc.thumbWrap}>
          <Image source={draft.uri} style={bc.thumb} contentFit="cover" />
          {draft.status === 'analyzing' && (
            <View style={bc.thumbOverlay}>
              <ActivityIndicator size="small" color="white" />
            </View>
          )}
          {draft.status === 'saved' && (
            <View style={[bc.thumbOverlay, { backgroundColor: 'rgba(16,185,129,0.7)' }]}>
              <Check size={20} color="white" strokeWidth={3} />
            </View>
          )}
        </View>

        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={bc.itemNum}>Item {index + 1}/{total}</Text>
            {draft.status === 'analyzing' && (
              <View style={bc.statusPill}>
                <ActivityIndicator size={10} color="#f8c0c8" />
                <Text style={[bc.statusTxt, { color: '#f8c0c8' }]}>Analysing…</Text>
              </View>
            )}
            {draft.status === 'ready' && draft.category && (
              <View style={[bc.statusPill, { backgroundColor: '#f0fdf4', borderColor: '#86efac' }]}>
                <Check size={10} color="#10B981" strokeWidth={3} />
                <Text style={[bc.statusTxt, { color: '#10B981' }]}>{draft.category}</Text>
              </View>
            )}
            {draft.status === 'error' && (
              <View style={[bc.statusPill, { backgroundColor: '#fff5f5', borderColor: '#fecaca' }]}>
                <AlertCircle size={10} color="#ef4444" />
                <Text style={[bc.statusTxt, { color: '#ef4444' }]}>Failed</Text>
              </View>
            )}
            {draft.status === 'saved' && (
              <View style={[bc.statusPill, { backgroundColor: '#f0fdf4', borderColor: '#86efac' }]}>
                <Check size={10} color="#10B981" strokeWidth={3} />
                <Text style={[bc.statusTxt, { color: '#10B981' }]}>Saved</Text>
              </View>
            )}
          </View>

          <TextInput
            value={draft.name}
            onChangeText={v => onChange({ name: v })}
            placeholder="Item name *"
            placeholderTextColor="#9ca3af"
            style={bc.nameInput}
            editable={!draft.skip && draft.status !== 'saved'}
          />
          {draft.status === 'error' && draft.error && (
            <Text style={{ color: '#ef4444', fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', marginTop: 2 }} numberOfLines={2}>{draft.error}</Text>
          )}
        </View>

        <View style={{ gap: 6 }}>
          <TouchableOpacity onPress={onToggleSkip} style={[bc.skipBtn, draft.skip && bc.skipBtnActive]} hitSlop={6}>
            <Text style={[bc.skipBtnTxt, draft.skip && { color: '#6b7280' }]}>{draft.skip ? 'Undo' : 'Skip'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onChange({ expanded: !draft.expanded })}
            style={bc.expandBtn}
            hitSlop={6}
          >
            {draft.expanded
              ? <ChevronUp size={16} color="#9ca3af" />
              : <ChevronDown size={16} color="#9ca3af" />}
          </TouchableOpacity>
        </View>
      </View>

      {/* Expanded details */}
      {draft.expanded && !draft.skip && draft.status !== 'saved' && (
        <View style={bc.details}>
          <Text style={bc.detailLabel}>Category *</Text>
          <View style={bc.chipRow}>
            {CATEGORIES.map(c => {
              const active = draft.category === c;
              return (
                <TouchableOpacity key={c} onPress={() => onChange({ category: c, subCategory: '' })} activeOpacity={0.8}>
                  {active
                    ? <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={bc.chip}><Text style={[bc.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{c}</Text></LinearGradient>
                    : <View style={bc.chip}><Text style={bc.chipTxt}>{c}</Text></View>}
                </TouchableOpacity>
              );
            })}
          </View>

          {draft.category && SUB_CATEGORIES[draft.category] && (
            <>
              <Text style={[bc.detailLabel, { marginTop: 10 }]}>Type</Text>
              <View style={bc.chipRow}>
                {SUB_CATEGORIES[draft.category].map(sc => {
                  const active = draft.subCategory === sc;
                  return (
                    <TouchableOpacity key={sc} onPress={() => onChange({ subCategory: sc })} activeOpacity={0.8}>
                      {active
                        ? <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={bc.chip}><Text style={[bc.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{sc}</Text></LinearGradient>
                        : <View style={bc.chip}><Text style={bc.chipTxt}>{sc}</Text></View>}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <Text style={[bc.detailLabel, { marginTop: 10 }]}>Colors</Text>
          <View style={bc.colorRow}>
            {COLORS.map(c => {
              const active = draft.colors.includes(c.name);
              return (
                <TouchableOpacity
                  key={c.name}
                  onPress={() => onChange({ colors: toggle(draft.colors, c.name) })}
                  style={bc.colorBtnWrap}
                  activeOpacity={0.8}
                >
                  <View style={[
                    bc.colorCircle,
                    { backgroundColor: c.value, borderColor: c.value === '#FFFFFF' ? '#e5e7eb' : c.value },
                    active && bc.colorCircleActive,
                  ]}>
                    {active && <Check size={12} color={c.value === '#FFFFFF' || c.value === '#FBBF24' ? '#374151' : 'white'} strokeWidth={3} />}
                  </View>
                  <Text style={[bc.colorLabel, active && { color: '#5c474a', fontFamily: 'PlusJakartaSans_600SemiBold' }]} numberOfLines={1}>
                    {c.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[bc.detailLabel, { marginTop: 10 }]}>Occasions</Text>
          <View style={bc.chipRow}>
            {OUTFIT_OCCASIONS.map(o => {
              const active = draft.occasions.includes(o);
              return (
                <TouchableOpacity key={o} onPress={() => onChange({ occasions: toggle(draft.occasions, o) })} activeOpacity={0.8}>
                  {active
                    ? <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={bc.chip}><Text style={[bc.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{o}</Text></LinearGradient>
                    : <View style={bc.chip}><Text style={bc.chipTxt}>{o}</Text></View>}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

function BatchReviewScreen({
  imageUris,
  onDone,
  addClothingItem,
}: {
  imageUris: string[];
  onDone: () => void;
  addClothingItem: (item: Omit<ClothingItem, 'id'>) => Promise<void>;
}) {
  const [drafts, setDrafts] = useState<BatchDraft[]>(
    imageUris.map(uri => ({
      uri, name: '', category: '', subCategory: '',
      colors: [], occasions: [], styles: [],
      status: 'analyzing', expanded: false, skip: false,
    }))
  );
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);

  // Analyse images sequentially on mobile (Android fetch aborts under concurrent load),
  // 2 concurrent on web where the network stack handles it fine
  useEffect(() => {
    const CONCURRENCY = Platform.OS === 'web' ? 2 : 1;
    let cancelled = false;

    async function processQueue() {
      const queue = imageUris.map((uri, i) => ({ uri, i }));
      let cursor = 0;

      async function processOne(idx: number, uri: string) {
        if (cancelled) return;
        try {
          const result = await analyzeImage(uri);
          if (cancelled) return;

          // If visibility check failed (person, non-clothing, multiple items, etc.)
          if (!result.visibilityOk && result.visibilityMessage) {
            setDrafts(prev => prev.map((d, j) => j !== idx ? d : {
              ...d, status: 'error', error: result.visibilityMessage, expanded: true,
            }));
            return;
          }

          const detected = result.item.category
            ? CATEGORIES.find(c => c.toLowerCase() === result.item.category!.toLowerCase())
            : undefined;
          setDrafts(prev => prev.map((d, j) => j !== idx ? d : {
            ...d,
            status: 'ready',
            processedUri: result.processedUri || undefined,
            name: result.item.name || '',
            category: detected || '',
            subCategory: result.item.subCategory && detected && SUB_CATEGORIES[detected]?.includes(result.item.subCategory)
              ? result.item.subCategory : '',
            colors: result.item.colors?.filter(c => COLORS.some(col => col.name === c)) ?? [],
            occasions: result.item.occasions?.filter((o: string) => OUTFIT_OCCASIONS.includes(o as any)) ?? [],
            styles: result.item.styles ?? [],
            expanded: !detected,
          }));
        } catch (err: any) {
          if (cancelled) return;
          setDrafts(prev => prev.map((d, j) => j !== idx ? d : {
            ...d, status: 'error', error: err?.message || 'Detection failed. Fill in details manually or skip.', expanded: true,
          }));
        }
      }

      async function worker() {
        while (true) {
          const next = cursor++;
          if (next >= queue.length) break;
          await processOne(queue[next].i, queue[next].uri);
        }
      }

      const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker());
      await Promise.all(workers);
    }

    processQueue();
    return () => { cancelled = true; };
  }, []);

  const update = useCallback((i: number, patch: Partial<BatchDraft>) => {
    setDrafts(prev => prev.map((d, idx) => idx === i ? { ...d, ...patch } : d));
  }, []);

  const handleSaveAll = async () => {
    const toSave = drafts.filter(d => !d.skip && d.status !== 'saved' && d.name.trim() && d.category);
    if (toSave.length === 0) {
      crossAlert('Nothing to save', 'Add a name and category to at least one item.');
      return;
    }
    setSaving(true);
    setSaveProgress(0);
    let saved = 0;
    for (const d of toSave) {
      try {
        const uploaded = await uploadClothingImage(d.processedUri || d.uri);
        await addClothingItem({
          name: d.name.trim(),
          category: d.category,
          subCategory: d.subCategory || undefined,
          image: uploaded,
          colors: d.colors,
          occasions: d.occasions,
          styles: d.styles,
        });
        setDrafts(prev => prev.map(x => x.uri === d.uri ? { ...x, status: 'saved' } : x));
        saved++;
        setSaveProgress(saved);
      } catch (err: any) {
        setDrafts(prev => prev.map(x => x.uri === d.uri ? { ...x, status: 'error', error: err.message } : x));
      }
    }
    setSaving(false);
    const skipped = drafts.filter(d => d.skip).length;
    const failed  = drafts.filter(d => d.status === 'error').length;
    crossAlert(
      'Done!',
      `${saved} item${saved !== 1 ? 's' : ''} added to your wardrobe.${skipped ? ` ${skipped} skipped.` : ''}${failed ? ` ${failed} failed.` : ''}`,
      [{ text: 'Go to Wardrobe', onPress: onDone }],
    );
  };

  const readyCount   = drafts.filter(d => !d.skip && d.status !== 'saved' && d.name.trim() && d.category).length;
  const savedCount   = drafts.filter(d => d.status === 'saved').length;
  const analyzingCount = drafts.filter(d => d.status === 'analyzing').length;

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>

        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity onPress={onDone} style={s.backBtn} hitSlop={8}>
            <ArrowLeft size={20} color="#374151" />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={s.headerTitle}>Batch Upload</Text>
            <Text style={{ fontSize: 11, fontFamily: 'PlusJakartaSans_500Medium', color: '#9ca3af' }}>
              {imageUris.length} photo{imageUris.length !== 1 ? 's' : ''}
              {analyzingCount > 0 ? ` · ${analyzingCount} analysing…` : ''}
            </Text>
          </View>
          <View style={{ width: 36, height: 36 }} />
        </View>

        {/* Summary banner */}
        {analyzingCount === 0 && (
          <View style={batchSt.summaryBanner}>
            <Sparkles size={14} color="#f8c0c8" />
            <Text style={batchSt.summaryTxt}>
              {readyCount + savedCount > 0
                ? `${readyCount} ready to save · tap a card to edit details`
                : 'Fill in name & category for each item'}
            </Text>
          </View>
        )}

        <FlatList
          data={drafts}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 120 }}
          renderItem={({ item: draft, index }) => (
            <BatchCard
              draft={draft}
              index={index}
              total={drafts.length}
              onChange={patch => update(index, patch)}
              onToggleSkip={() => update(index, { skip: !draft.skip })}
            />
          )}
        />

        {/* Save all bar */}
        <View style={batchSt.saveBar}>
          {saving && (
            <Text style={batchSt.progressTxt}>
              Saving {saveProgress}/{readyCount + savedCount}…
            </Text>
          )}
          <TouchableOpacity
            onPress={handleSaveAll}
            disabled={saving || (readyCount === 0 && savedCount === drafts.filter(d => !d.skip).length)}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={readyCount > 0 && !saving ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={batchSt.saveBtn}
            >
              {saving
                ? <ActivityIndicator size="small" color="white" />
                : <Check size={18} color={readyCount > 0 ? 'white' : '#9ca3af'} strokeWidth={3} />}
              <Text style={[batchSt.saveBtnTxt, readyCount === 0 && !saving && { color: '#9ca3af' }]}>
                {saving ? `Saving…` : `Save All (${readyCount} item${readyCount !== 1 ? 's' : ''})`}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

// ── Single item add / edit ─────────────────────────────────────

export function AddItemsPage({
  onNavigate,
  addClothingItem,
  updateClothingItem,
  deleteClothingItem,
  initialImageUri,
  batchImageUris,
  editItem,
}: AddItemsPageProps) {

  // Route to batch mode if multiple images passed
  if (batchImageUris && batchImageUris.length > 1) {
    return (
      <BatchReviewScreen
        imageUris={batchImageUris}
        onDone={() => onNavigate('home')}
        addClothingItem={addClothingItem}
      />
    );
  }

  return (
    <SingleAddPage
      onNavigate={onNavigate}
      addClothingItem={addClothingItem}
      updateClothingItem={updateClothingItem}
      deleteClothingItem={deleteClothingItem}
      initialImageUri={initialImageUri ?? (batchImageUris?.[0])}
      editItem={editItem}
    />
  );
}

// ── Single add / edit page (unchanged logic) ───────────────────

function SingleAddPage({
  onNavigate,
  addClothingItem,
  updateClothingItem,
  deleteClothingItem,
  initialImageUri,
  editItem,
}: Omit<AddItemsPageProps, 'batchImageUris'>) {
  const { width } = useWindowDimensions();
  const isEdit = !!editItem;

  const [name, setName]               = useState(editItem?.name ?? '');
  const [category, setCategory]       = useState(editItem?.category ?? '');
  const [subCategory, setSubCategory] = useState(editItem?.subCategory ?? '');
  const [selColors, setSelColors]     = useState<string[]>(editItem?.colors ?? []);
  const [selOccasions, setSelOccasions] = useState<string[]>(editItem?.occasions ?? []);
  const [detectedStyles, setDetectedStyles] = useState<string[]>(editItem?.styles ?? []);
  const [notes, setNotes]             = useState(editItem?.notes ?? '');
  const [imageUri, setImageUri]       = useState(initialImageUri || editItem?.image || '');
  const [rotation, setRotation]       = useState(0);
  const [bgRemovedUri, setBgRemovedUri] = useState<string | null>(null); // null = not done yet
  const [bgRemoving, setBgRemoving]   = useState(false);
  const [saved, setSaved]             = useState(false);
  const [saving, setSaving]           = useState(false);
  const [saveError, setSaveError]     = useState<string | null>(null);
  const [detecting, setDetecting]     = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);
  const [visibilityWarning, setVisibilityWarning] = useState<string | null>(null);
  const [personDetected, setPersonDetected] = useState(false);
  const [multiItemDetected, setMultiItemDetected] = useState(false);
  const [croppingDetected, setCroppingDetected] = useState(false);
  const [nonClothingDetected, setNonClothingDetected] = useState(false);
  const [qualityIssues, setQualityIssues] = useState<string[]>([]);

  useEffect(() => {
    if (!imageUri) return;
    if (imageUri.startsWith('data:') || imageUri.startsWith('http')) return;
    setBgRemovedUri(null);
    runAnalysis(imageUri);
    runBgRemoval(imageUri);
  }, [imageUri]);

  const runBgRemoval = async (uri: string) => {
    setBgRemoving(true);
    try {
      // Upload first to get a public URL the backend can fetch
      const uploaded = await uploadClothingImage(uri);
      const noBg = await removeBgFromUrl(uploaded);
      setBgRemovedUri(noBg);
    } catch {
      setBgRemovedUri(''); // empty string = failed, use original
    } finally {
      setBgRemoving(false);
    }
  };

  const runAnalysis = async (uri: string) => {
    setDetecting(true);
    setDetectError(null);
    setVisibilityWarning(null);
    setPersonDetected(false);
    setMultiItemDetected(false);
    setCroppingDetected(false);
    setNonClothingDetected(false);
    setQualityIssues([]);
    try {
      const result = await analyzeImage(uri);
      const msg = result.visibilityMessage?.toLowerCase() ?? '';

      if (!result.visibilityOk && result.visibilityMessage) {
        const hasPerson      = msg.includes('person') || msg.includes('wearing');
        const hasMulti       = msg.includes('more than one') || msg.includes('multiple');
        const hasCrop        = msg.includes('cut off') || msg.includes('cropped') || msg.includes('step back');
        const hasNonClothing = msg.includes('not') && msg.includes('clothing item');

        if (hasPerson) {
          setPersonDetected(true);
          setVisibilityWarning(result.visibilityMessage);
          return;
        }
        if (hasNonClothing) {
          setNonClothingDetected(true);
          setVisibilityWarning(result.visibilityMessage);
          return;
        }
        if (hasMulti) {
          setMultiItemDetected(true);
          setVisibilityWarning(result.visibilityMessage);
          return;
        }
        if (hasCrop) {
          setCroppingDetected(true);
          setVisibilityWarning(result.visibilityMessage);
          return;
        }

        setVisibilityWarning(result.visibilityMessage);
        return;
      }

      if (result.qualityIssues.length > 0) setQualityIssues(result.qualityIssues);
      const detected = result.item.category
        ? CATEGORIES.find(c => c.toLowerCase() === result.item.category!.toLowerCase())
        : undefined;
      if (!detected) {
        setDetectError("Couldn't detect clothing category. Please select one manually.");
      } else {
        setCategory(detected);
        setDetectError(null);
        if (result.item.name && !name) setName(result.item.name);
        if (result.item.colors?.length) setSelColors(result.item.colors.filter(c => COLORS.some(col => col.name === c)));
        if (result.item.subCategory && SUB_CATEGORIES[detected]?.includes(result.item.subCategory)) {
          setSubCategory(result.item.subCategory);
        }
        if (result.item.occasions?.length) setSelOccasions(result.item.occasions.filter((o: string) => OUTFIT_OCCASIONS.includes(o as any)));
        if (result.item.styles?.length) setDetectedStyles(result.item.styles);
      }
    } catch (err: any) {
      const isNetwork = err.name === 'AbortError' || err.message?.includes('Network') || err.message?.includes('fetch');
      setDetectError(
        isNetwork
          ? 'Network error — could not reach the server. Tap retry or select a category manually.'
          : `Couldn't analyse the photo: ${err.message ?? 'Unknown error'}. Please select a category manually.`
      );
    } finally {
      setDetecting(false);
    }
  };

  const handleRetakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      const { status: galStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (galStatus !== 'granted') { crossAlert('Permission needed', 'Please allow camera or photo library access.'); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.85 });
      if (!res.canceled) { setImageUri(res.assets[0].uri); setRotation(0); }
      return;
    }
    crossAlert('Update Photo', 'Choose how to add the new photo', [
      { text: 'Take Photo', onPress: async () => {
        const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
        if (!res.canceled) { setImageUri(res.assets[0].uri); setRotation(0); }
      }},
      { text: 'Choose from Gallery', onPress: async () => {
        const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.85 });
        if (!res.canceled) { setImageUri(res.assets[0].uri); setRotation(0); }
      }},
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const toggle = (arr: string[], setArr: (v: string[]) => void, val: string) =>
    setArr(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);

  const handleSave = async () => {
    if (!name.trim() || !category) return;
    if (personDetected) {
      crossAlert('Photo not allowed', 'Please upload a photo of the clothing item on its own, without a person wearing it.');
      return;
    }
    if (multiItemDetected) {
      crossAlert('Multiple items detected', 'Please upload one clothing item per photo.');
      return;
    }
    if (croppingDetected) {
      crossAlert('Item is cropped', 'Please retake the photo so the full garment is visible in the frame.');
      return;
    }
    setSaving(true); setSaveError(null);
    try {
      let imageUrl = imageUri;
      if (imageUri && !imageUri.startsWith('http')) {
        let uriToUpload = bgRemovedUri || imageUri;
        if (rotation !== 0) {
          uriToUpload = await rotateImageUri(uriToUpload, rotation);
        }
        imageUrl = await uploadClothingImage(uriToUpload);
      } else if (imageUri.startsWith('http') && rotation !== 0) {
        const rotatedUri = await rotateImageUri(imageUri, rotation);
        imageUrl = await uploadClothingImage(rotatedUri);
      }
      const itemData = {
        name: name.trim(), category,
        subCategory: subCategory || undefined,
        image: imageUrl || '',
        colors: selColors, occasions: selOccasions,
        styles: detectedStyles.length ? detectedStyles : undefined,
        notes: notes.trim() || undefined,
      };
      if (isEdit && editItem && updateClothingItem) {
        await updateClothingItem({ ...editItem, ...itemData });
      } else {
        await addClothingItem(itemData);
      }
      setSaved(true);
      setTimeout(() => onNavigate('home'), 1200);
    } catch (err: any) {
      setSaveError(`Failed to save to wardrobe: ${err.message ?? 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!editItem || !deleteClothingItem) return;
    crossAlert(
      'Delete item?',
      `"${editItem.name}" will be permanently removed from your wardrobe along with any related outfits.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => {
          onNavigate('home');
          deleteClothingItem(editItem.id);
        }},
      ],
    );
  };

  const canSave = name.trim().length > 0 && category.length > 0 && !saving && !bgRemoving
    && !personDetected && !multiItemDetected && !croppingDetected && !nonClothingDetected;

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => onNavigate('home')} style={s.backBtn} hitSlop={8}>
            <ArrowLeft size={20} color="#374151" />
          </TouchableOpacity>
          <Text style={s.headerTitle}>{isEdit ? 'Edit Item' : 'Add Item'}</Text>
          {isEdit && deleteClothingItem ? (
            <TouchableOpacity onPress={handleDelete} style={[s.backBtn, { backgroundColor: '#fee2e2' }]} hitSlop={8}>
              <Trash2 size={20} color="#ef4444" />
            </TouchableOpacity>
          ) : <View style={{ width: 36, height: 36 }} />}
        </View>

        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {imageUri ? (
            <View style={s.imgPreview}>
              <Image source={imageUri} style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${rotation}deg` }] }]} contentFit="contain" />
              <TouchableOpacity style={[s.rotateBtn, bgRemoving && { opacity: 0.4 }]} onPress={() => !bgRemoving && setRotation(r => (r + 90) % 360)} activeOpacity={0.8} disabled={bgRemoving}>
                <RotateCw size={13} color="white" />
              </TouchableOpacity>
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

          {qualityIssues.length > 0 && (
            <View style={[s.banner, s.bannerWarn]}>
              <AlertCircle size={16} color="#f59e0b" />
              <Text style={[s.bannerTxt, { color: '#b45309' }]}>{qualityIssues[0]}</Text>
            </View>
          )}
          {!detecting && personDetected && visibilityWarning && (
            <View style={[s.banner, s.bannerError]}>
              <AlertCircle size={16} color="#ef4444" />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[s.bannerTxt, { color: '#ef4444', fontFamily: 'PlusJakartaSans_700Bold' }]}>
                  Person detected in photo
                </Text>
                <Text style={[s.bannerTxt, { color: '#ef4444' }]}>
                  Please upload a photo of the item on its own (laid flat or on a hanger), not while being worn.
                </Text>
                <TouchableOpacity onPress={handleRetakePhoto} style={s.reuploadBtn} activeOpacity={0.85}>
                  <RefreshCw size={12} color="white" />
                  <Text style={s.reuploadBtnTxt}>Re-upload Photo</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {!detecting && multiItemDetected && visibilityWarning && (
            <View style={[s.banner, s.bannerError]}>
              <AlertCircle size={16} color="#ef4444" />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[s.bannerTxt, { color: '#ef4444', fontFamily: 'PlusJakartaSans_700Bold' }]}>
                  Multiple items detected
                </Text>
                <Text style={[s.bannerTxt, { color: '#ef4444' }]}>
                  Each photo should contain only one clothing item. Please upload tops and bottoms separately.
                </Text>
                <TouchableOpacity onPress={handleRetakePhoto} style={s.reuploadBtn} activeOpacity={0.85}>
                  <RefreshCw size={12} color="white" />
                  <Text style={s.reuploadBtnTxt}>Re-upload Photo</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {!detecting && croppingDetected && visibilityWarning && (
            <View style={[s.banner, s.bannerError]}>
              <AlertCircle size={16} color="#ef4444" />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[s.bannerTxt, { color: '#ef4444', fontFamily: 'PlusJakartaSans_700Bold' }]}>
                  Item is cropped
                </Text>
                <Text style={[s.bannerTxt, { color: '#ef4444' }]}>
                  {visibilityWarning}
                </Text>
                <TouchableOpacity onPress={handleRetakePhoto} style={s.reuploadBtn} activeOpacity={0.85}>
                  <RefreshCw size={12} color="white" />
                  <Text style={s.reuploadBtnTxt}>Re-upload Photo</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {!detecting && nonClothingDetected && visibilityWarning && (
            <View style={[s.banner, s.bannerError]}>
              <AlertCircle size={16} color="#ef4444" />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[s.bannerTxt, { color: '#ef4444', fontFamily: 'PlusJakartaSans_700Bold' }]}>
                  Not a clothing item
                </Text>
                <Text style={[s.bannerTxt, { color: '#ef4444' }]}>
                  Please upload a photo of a garment (e.g. shirt, pants, dress, jacket).
                </Text>
                <TouchableOpacity onPress={handleRetakePhoto} style={s.reuploadBtn} activeOpacity={0.85}>
                  <RefreshCw size={12} color="white" />
                  <Text style={s.reuploadBtnTxt}>Re-upload Photo</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {!detecting && visibilityWarning && !personDetected && !multiItemDetected && !croppingDetected && !nonClothingDetected && (
            <View style={[s.banner, s.bannerError]}>
              <AlertCircle size={16} color="#ef4444" />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[s.bannerTxt, { color: '#ef4444' }]}>{visibilityWarning}</Text>
                <TouchableOpacity onPress={handleRetakePhoto} style={s.reuploadBtn} activeOpacity={0.85}>
                  <RefreshCw size={12} color="white" />
                  <Text style={s.reuploadBtnTxt}>Retake Photo</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {detecting && (
            <View style={s.banner}>
              <ActivityIndicator size="small" color="#f8c0c8" />
              <Text style={s.bannerTxt}>Analysing clothing…</Text>
            </View>
          )}
          {!detecting && detectError && (
            <View style={[s.banner, s.bannerError]}>
              <AlertCircle size={16} color="#ef4444" />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[s.bannerTxt, { color: '#ef4444' }]}>{detectError}</Text>
                {imageUri && (
                  <TouchableOpacity onPress={() => runAnalysis(imageUri)} style={s.reuploadBtn} activeOpacity={0.85}>
                    <RefreshCw size={12} color="white" />
                    <Text style={s.reuploadBtnTxt}>Retry</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
          {!detecting && !detectError && !visibilityWarning && category && imageUri && (
            <View style={[s.banner, s.bannerSuccess]}>
              <Check size={16} color="#10b981" strokeWidth={3} />
              <Text style={[s.bannerTxt, { color: '#10b981' }]}>
                Detected as <Text style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>{category}</Text>
                {subCategory ? ` · ${subCategory}` : ''} — you can change it below
              </Text>
            </View>
          )}

          <View style={s.section}>
            <Text style={s.sectionLabel}>Item Name *</Text>
            <TextInput value={name} onChangeText={setName} placeholder="e.g. White Linen Blouse" placeholderTextColor="#9ca3af" style={s.input} />
          </View>

          <View style={s.section}>
            <Text style={s.sectionLabel}>Category *</Text>
            <View style={s.chipRow}>
              {CATEGORIES.map(c => {
                const active = category === c;
                return (
                  <TouchableOpacity key={c} onPress={() => { setCategory(c); setSubCategory(''); }} activeOpacity={0.8}>
                    {active
                      ? <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.chip}><Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{c}</Text></LinearGradient>
                      : <View style={s.chip}><Text style={s.chipTxt}>{c}</Text></View>}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {category && SUB_CATEGORIES[category] && (
            <View style={s.section}>
              <Text style={s.sectionLabel}>Type</Text>
              <View style={s.chipRow}>
                {SUB_CATEGORIES[category].map(sc => {
                  const active = subCategory === sc;
                  return (
                    <TouchableOpacity key={sc} onPress={() => setSubCategory(sc)} activeOpacity={0.8}>
                      {active
                        ? <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.chip}><Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{sc}</Text></LinearGradient>
                        : <View style={s.chip}><Text style={s.chipTxt}>{sc}</Text></View>}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          <View style={s.section}>
            <Text style={s.sectionLabel}>Colors</Text>
            <View style={s.colorRow}>
              {COLORS.map(c => {
                const active = selColors.includes(c.name);
                return (
                  <TouchableOpacity key={c.name} onPress={() => toggle(selColors, setSelColors, c.name)} style={s.colorBtnWrap} activeOpacity={0.8}>
                    <View style={[s.colorCircle, { backgroundColor: c.value, borderColor: c.value === '#FFFFFF' ? '#e5e7eb' : c.value }, active && s.colorCircleActive]}>
                      {active && <Check size={14} color={c.value === '#FFFFFF' || c.value === '#FBBF24' ? '#374151' : 'white'} strokeWidth={3} />}
                    </View>
                    <Text style={[s.colorLabel, active && { color: '#5c474a', fontFamily: 'PlusJakartaSans_600SemiBold' }]} numberOfLines={1}>{c.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={s.section}>
            <Text style={s.sectionLabel}>Occasion</Text>
            <View style={s.chipRow}>
              {OUTFIT_OCCASIONS.map(oc => {
                const active = selOccasions.includes(oc);
                return (
                  <TouchableOpacity key={oc} onPress={() => toggle(selOccasions, setSelOccasions, oc)} activeOpacity={0.8}>
                    {active
                      ? <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.chip}><Text style={[s.chipTxt, { color: 'white', fontFamily: 'PlusJakartaSans_700Bold' }]}>{oc}</Text></LinearGradient>
                      : <View style={s.chip}><Text style={s.chipTxt}>{oc}</Text></View>}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={s.section}>
            <Text style={s.sectionLabel}>Notes (optional)</Text>
            <TextInput value={notes} onChangeText={setNotes} placeholder="Any extra details…" placeholderTextColor="#9ca3af" multiline numberOfLines={3} style={[s.input, s.textarea]} />
          </View>

          {saveError && (
            <View style={[s.banner, s.bannerError]}>
              <AlertCircle size={16} color="#ef4444" />
              <Text style={[s.bannerTxt, { color: '#ef4444' }]}>{saveError}</Text>
            </View>
          )}

          <TouchableOpacity onPress={handleSave} disabled={!canSave || saved} activeOpacity={0.85} style={{ marginBottom: 48 }}>
            <LinearGradient
              colors={saved ? ['#10B981', '#10B981'] : canSave ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.saveBtn}
            >
              {saving
                ? <><ActivityIndicator size="small" color="white" /><Text style={s.saveBtnTxt}>Saving…</Text></>
                : saved
                  ? <><Check size={20} color="white" strokeWidth={3} /><Text style={s.saveBtnTxt}>{isEdit ? 'Updated!' : 'Saved!'}</Text></>
                  : bgRemoving && name.trim() && category
                    ? <><ActivityIndicator size="small" color="#9ca3af" /><Text style={[s.saveBtnTxt, { color: '#9ca3af' }]}>Processing image…</Text></>
                    : <Text style={[s.saveBtnTxt, !canSave && { color: '#9ca3af' }]}>{isEdit ? 'Save Changes' : 'Add to Wardrobe'}</Text>}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

// ── Batch card styles ──────────────────────────────────────────
const bc = StyleSheet.create({
  card: {
    backgroundColor: 'white', borderRadius: 18, padding: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
    borderWidth: 1.5, borderColor: '#f3f4f6',
  },
  cardSkipped: { opacity: 0.45 },
  cardHeader: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  thumbWrap: { width: 64, height: 64, borderRadius: 12, overflow: 'hidden', backgroundColor: '#f3f4f6', flexShrink: 0 },
  thumb: { width: '100%', height: '100%' },
  thumbOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  itemNum: { fontSize: 11, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#9ca3af' },
  statusPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 100,
    backgroundColor: '#f9fafb', borderWidth: 1, borderColor: '#e5e7eb',
  },
  statusTxt: { fontSize: 10, fontFamily: 'PlusJakartaSans_600SemiBold', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  nameInput: {
    borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 8, fontSize: 13,
    color: '#111827', fontFamily: 'PlusJakartaSans_500Medium',
    backgroundColor: '#f9fafb',
  },
  skipBtn: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 100,
    backgroundColor: '#f3f4f6',
  },
  skipBtnActive: { backgroundColor: '#e5e7eb' },
  skipBtnTxt: { fontSize: 11, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#ef4444', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  expandBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },

  details: { marginTop: 12, gap: 4 },
  detailLabel: { fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', marginBottom: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 100, backgroundColor: '#f3f4f6', justifyContent: 'center', alignItems: 'center' },
  chipTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  colorBtnWrap: { alignItems: 'center', gap: 3, flexBasis: '14.28%' },
  colorCircle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  colorCircleActive: { borderWidth: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 },
  colorLabel: { fontSize: 8, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', textAlign: 'center' },
});

const batchSt = StyleSheet.create({
  summaryBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginBottom: 4, marginTop: 8,
    backgroundColor: '#fff0f4', borderRadius: 10, borderWidth: 1, borderColor: '#f8c0c8',
    paddingHorizontal: 12, paddingVertical: 8,
  },
  summaryTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium', color: '#c4929a', flex: 1 },
  saveBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'white', padding: 16,
    borderTopWidth: 1, borderTopColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: -3 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 10,
    gap: 8,
  },
  progressTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium', color: '#9ca3af', textAlign: 'center' },
  saveBtn: {
    height: 52, borderRadius: 100, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,
  },
  saveBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
});

// ── Single page styles ─────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1 },
  header: {
    backgroundColor: 'white', flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  scroll: { padding: 20, gap: 24 },
  imgPreview: { aspectRatio: 3 / 4, borderRadius: 20, overflow: 'hidden', backgroundColor: '#f9fafb' },
  imgPlaceholder: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  imgPlaceholderTxt: { fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium', color: '#9ca3af' },
  imgLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  imgLoadingTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white' },
  rotateBtn: {
    position: 'absolute', bottom: 10, left: 10,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 100,
    width: 32, height: 32,
  },
  retakeBtn: {
    position: 'absolute', bottom: 10, right: 10,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 100,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  retakeBtnTxt: { fontSize: 10, fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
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
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100, backgroundColor: '#f3f4f6', justifyContent: 'center', alignItems: 'center' },
  chipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  colorBtnWrap: { alignItems: 'center', gap: 5, flexBasis: '14.28%' },
  colorCircle: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  colorCircleActive: { borderWidth: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 },
  colorLabel: { fontSize: 9, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', textAlign: 'center' },
  saveBtn: {
    height: 56, borderRadius: 100, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6,
  },
  saveBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  banner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: '#f9fafb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11,
    borderWidth: 1, borderColor: '#e5e7eb',
  },
  bannerError:   { backgroundColor: '#fff5f5', borderColor: '#fecaca' },
  bannerWarn:    { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  bannerSuccess: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  bannerTxt: { flex: 1, fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#6b7280' },
  reuploadBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#ef4444', borderRadius: 100,
    paddingHorizontal: 12, paddingVertical: 7, alignSelf: 'flex-start',
  },
  reuploadBtnTxt: { fontSize: 12, fontFamily: 'PlusJakartaSans_700Bold', color: 'white', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
});

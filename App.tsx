import { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, LogBox, Platform } from 'react-native';
import { crossAlert } from './src/services/alert';

LogBox.ignoreLogs([
  'expo-notifications',
  '`expo-notifications` functionality is not fully supported in Expo Go',
  'Android Push notifications (remote notifications) functionality provided by expo-notifications was removed',
]);
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import * as SplashScreen from 'expo-splash-screen';
import * as Linking from 'expo-linking';
import { LinearGradient } from 'expo-linear-gradient';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { supabase } from './src/services/supabase';
import {
  hasSeenStylePrefs, markStylePrefsSeen,
  getCachedWardrobe, setCachedWardrobe,
} from './src/services/storage';
import {
  getWardrobeItems, addWardrobeItem,
  updateWardrobeItem, deleteWardrobeItem,
  getSavedOutfits, deleteSavedOutfit,
  getFavourites, deleteFavourite,
  getCalendarEvents, deleteCalendarEvent,
  getUserBootstrap,
} from './src/services/api';
import type { SavedOutfit } from './src/services/api';
import { WelcomeScreen } from './src/components/WelcomeScreen';
import { StylePreferencesScreen } from './src/components/StylePreferencesScreen';
import { HomePage } from './src/components/HomePage';
import { WardrobePage } from './src/components/WardrobePage';
import { OutfitRecommendationsSwipe } from './src/components/OutfitRecommendationsSwipe';
import { CalendarPage } from './src/components/CalendarPage';
import { ProfilePage } from './src/components/ProfilePage';
import { ScanPage } from './src/components/ScanPage';
import { AddItemsPage } from './src/components/AddItemsPage';
import { ResetPasswordScreen } from './src/components/ResetPasswordScreen';

SplashScreen.preventAutoHideAsync();

export interface ClothingItem {
  id: string; name: string; category: string;
  subCategory?: string; image: string; colors?: string[];
  occasions?: string[]; styles?: string[];
  notes?: string; userId?: string; createdAt?: string;
}


// ─────────────────────────────────────────────────────────────
function AppInner() {
  const { user, loading, signOut } = useAuth();

  const [page, setPage]         = useState<string>('welcome');
  const [navData, setNavData]   = useState<any>(null);
  const [appReady, setAppReady] = useState(false);   // true once we've checked storage
  const [showPrefs, setShowPrefs] = useState(false);
  const [items, setItems]           = useState<ClothingItem[]>([]);
  const [favIds, setFavIds]         = useState<string[]>([]);
  const [wardrobeCanvas, setWardrobeCanvas] = useState<string[]>([]); // persisted item IDs on Mix&Match canvas
  const [bgRemovedCache, setBgRemovedCache] = useState<Record<string, string>>({}); // itemId → bg-removed URI
  // Persist recommendations state across navigation
  const [recoQueue, setRecoQueue]   = useState<any[]>([]);
  const [recoIdx, setRecoIdx]       = useState(0);
  const [recoLiked, setRecoLiked]   = useState<any[]>([]);
  const [recoPhase, setRecoPhase]   = useState<'filter' | 'swiping' | 'finished'>('filter');
  const [calPlans, setCalPlans]     = useState<{ date: string; outfitName: string; outfitType: 'saved' | 'favorite'; itemIds?: string[] }[]>([]);
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);
  const [favOutfits, setFavOutfits]     = useState<SavedOutfit[]>([]);

  const prevUserRef = useRef<typeof user>(null);
  const recoveryInProgress = useRef(false);

  // ── Load wardrobe from DB whenever user is logged in ─────────
  useEffect(() => {
    if (!user) { setItems([]); setFavIds([]); setSavedOutfits([]); setFavOutfits([]); return; }

    // Show cached data instantly while fresh data loads
    getCachedWardrobe(user.id).then(cached => {
      if (cached) {
        setItems(cached.items ?? []);
        setSavedOutfits(cached.savedOutfits ?? []);
        setFavOutfits(cached.favourites ?? []);
      }
    });

    // Fetch fresh data from single bootstrap endpoint
    getUserBootstrap()
      .then(data => {
        setItems(data.items);
        setSavedOutfits(data.savedOutfits);
        setFavOutfits(data.favourites);
        setCachedWardrobe(user.id, data);
      })
      .catch(() => {
        // Fallback to individual requests if bootstrap fails
        getWardrobeItems().then(setItems).catch(() => {});
        getSavedOutfits().then(setSavedOutfits).catch(() => {});
        getFavourites().then(setFavOutfits).catch(() => {});
      });
  }, [user]);

  // ── On mount: restore session state from storage ─────────────
  useEffect(() => {
    if (loading) return; // wait for Supabase auth to resolve first

    const bootstrap = async () => {
      // Check if we're opening from a recovery link (initial URL on web)
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        const frag = initialUrl.includes('#') ? initialUrl.split('#')[1] : initialUrl.split('?')[1] ?? '';
        const p = new URLSearchParams(frag);
        if (p.get('type') === 'recovery' && p.get('access_token') && p.get('refresh_token')) {
          recoveryInProgress.current = true;
          setNavData({ accessToken: p.get('access_token'), refreshToken: p.get('refresh_token') });
          setPage('reset-password');
          // Clear URL hash so refresh doesn't re-trigger
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.history.replaceState(null, '', window.location.pathname);
          }
          setAppReady(true);
          return;
        }
      }

      if (user) {
        const alreadySeenPrefs = await hasSeenStylePrefs(user.id);
        if (!alreadySeenPrefs) {
          setShowPrefs(true);
        } else {
          setPage('home');
        }
      } else {
        setPage('welcome');
      }
      setAppReady(true);
    };

    bootstrap();
  }, [loading]); // only run once after auth loading resolves

  // ── Watch for login / logout changes ─────────────────────────
  useEffect(() => {
    const prev = prevUserRef.current;
    prevUserRef.current = user;

    if (!appReady) return; // don't fire during initial bootstrap

    if (prev && !user) {
      // Just logged out — skip if recovery flow (signOut after updateUser)
      if (recoveryInProgress.current) return;
      setItems([]);
      setFavIds([]);
      setCalPlans([]);
      setSavedOutfits([]);
      setFavOutfits([]);
      setWardrobeCanvas([]);
      setBgRemovedCache({});
      setRecoQueue([]);
      setRecoIdx(0);
      setRecoLiked([]);
      setRecoPhase('filter');
      setPage('welcome');
      setShowPrefs(false);
    } else if (!prev && user) {
      // Just logged in — but skip redirect if this is a password recovery flow
      if (recoveryInProgress.current) return;
      hasSeenStylePrefs(user.id).then(seen => {
        if (!seen) setShowPrefs(true);
        else setPage('home');
      });
    } else if (prev && user && prev.id !== user.id) {
      // Different user logged in on same device — reset state and re-check prefs
      setItems([]);
      setFavIds([]);
      setCalPlans([]);
      setWardrobeCanvas([]);
      setBgRemovedCache({});
      setRecoQueue([]);
      setRecoIdx(0);
      setRecoLiked([]);
      setRecoPhase('filter');
      hasSeenStylePrefs(user.id).then(seen => {
        if (!seen) setShowPrefs(true);
        else setPage('home');
      });
    }
  }, [user, appReady]);

  // ── Deep link handler (email confirmation) ────────────────────
  useEffect(() => {
    const handleUrl = async (url: string) => {
      if (!url) return;
      const fragment     = url.includes('#') ? url.split('#')[1] : url.split('?')[1] ?? '';
      const params       = new URLSearchParams(fragment);
      const accessToken  = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      const type         = params.get('type');
      if (accessToken && refreshToken) {
        if (type === 'recovery') {
          recoveryInProgress.current = true;
          setNavData({ accessToken, refreshToken });
          setPage('reset-password');
        } else {
          const { data: sessData } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          if (type === 'signup') {
            const uid = sessData.session?.user?.id;
            const seen = uid ? await hasSeenStylePrefs(uid) : false;
            if (!seen) setShowPrefs(true);
            else setPage('home');
          } else {
            setPage('home');
          }
        }
      }
    };
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => sub.remove();
  }, []);


  // ── Style prefs completed ────────────────────────────────────
  const handlePrefsComplete = async () => {
    if (user) await markStylePrefsSeen(user.id);
    setShowPrefs(false);
    setPage('home');
  };

  // ── Logout ────────────────────────────────────────────────────
  const handleLogout = async () => {
    await signOut();
    // NOTE: do NOT clear style prefs on logout — if the same
    // person logs back in they don't need to redo preferences.
    // Only clear if you want a full device reset.
    setPage('welcome');
    setShowPrefs(false);
  };

  // ── Navigation ────────────────────────────────────────────────
  const nav = (p: string, data?: any) => { setNavData(data ?? null); setPage(p); };

  const addItem = async (item: Omit<ClothingItem, 'id'>) => {
    const saved = await addWardrobeItem(item);
    setItems(p => [saved, ...p]);
  };

  const updateItem = async (u: ClothingItem) => {
    await updateWardrobeItem(u);
    setItems(p => p.map(i => i.id === u.id ? u : i));
  };

  const deleteItem = async (id: string) => {
    // Fetch all related outfits and calendar events that contain this item
    let affectedSaved: { id: string; name: string }[] = [];
    let affectedFavs: { id: string; name: string }[] = [];
    let affectedEvents: { id: string; outfitName: string; date: string }[] = [];
    try {
      const [saved, favs, events] = await Promise.all([
        getSavedOutfits(), getFavourites(), getCalendarEvents(),
      ]);
      affectedSaved  = saved.filter(o => o.itemIds?.includes(id)).map(o => ({ id: o.id, name: o.name }));
      affectedFavs   = favs.filter(o => o.itemIds?.includes(id)).map(o => ({ id: o.id, name: o.name }));
      affectedEvents = (events as any[])
        .filter(e => (e.itemIds ?? []).includes(id))
        .map(e => ({ id: e.id, date: e.date, outfitName: e.outfitName }));
    } catch {}

    const totalOutfits = affectedSaved.length + affectedFavs.length;
    const totalEvents  = affectedEvents.length;
    const hasRelated   = totalOutfits > 0 || totalEvents > 0;

    const outfitNames = [
      ...affectedSaved.map(o => o.name),
      ...affectedFavs.map(o => o.name),
    ];
    const uniqueOutfitNames = [...new Set(outfitNames)];

    let message = 'This item will be permanently removed from your wardrobe.';
    if (hasRelated) {
      const lines: string[] = [];
      if (uniqueOutfitNames.length > 0) {
        lines.push(
          `${totalOutfits} saved outfit${totalOutfits !== 1 ? 's' : ''} will also be deleted:\n` +
          uniqueOutfitNames.slice(0, 5).map(n => `  · ${n}`).join('\n') +
          (uniqueOutfitNames.length > 5 ? `\n  · ...and ${uniqueOutfitNames.length - 5} more` : ''),
        );
      }
      if (totalEvents > 0) {
        lines.push(`${totalEvents} calendar event${totalEvents !== 1 ? 's' : ''} will also be removed.`);
      }
      message = lines.join('\n\n');
    }

    crossAlert(
      hasRelated ? 'Delete item & related outfits?' : 'Delete item?',
      message,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setItems(p => p.filter(i => i.id !== id));
            setCalPlans(p => p.filter(e => !(e.itemIds ?? []).includes(id)));
            setSavedOutfits(p => p.filter(o => !o.itemIds?.includes(id)));
            setFavOutfits(p => p.filter(o => !o.itemIds?.includes(id)));
            await Promise.allSettled([
              deleteWardrobeItem(id),
              ...affectedSaved.map(o => deleteSavedOutfit(o.id)),
              ...affectedFavs.map(o => deleteFavourite(o.id)),
              ...affectedEvents.map(e => deleteCalendarEvent(e.id)),
            ]);
          },
        },
      ],
    );
  };

  const bulkDeleteItems = async (ids: string[]) => {
    const [saved, favs, events] = await Promise.all([
      getSavedOutfits().catch(() => [] as SavedOutfit[]),
      getFavourites().catch(() => [] as SavedOutfit[]),
      getCalendarEvents().catch(() => [] as any[]),
    ]);
    const idSet = new Set(ids);
    const affectedSaved  = saved.filter(o => o.itemIds?.some(i => idSet.has(i)));
    const affectedFavs   = favs.filter(o => o.itemIds?.some(i => idSet.has(i)));
    const affectedEvents = (events as any[]).filter(e => (e.itemIds ?? []).some((i: string) => idSet.has(i)));

    setItems(p => p.filter(i => !idSet.has(i.id)));
    setCalPlans(p => p.filter(e => !(e.itemIds ?? []).some(i => idSet.has(i))));
    setSavedOutfits(p => p.filter(o => !o.itemIds?.some(i => idSet.has(i))));
    setFavOutfits(p => p.filter(o => !o.itemIds?.some(i => idSet.has(i))));

    await Promise.allSettled([
      ...ids.map(id => deleteWardrobeItem(id)),
      ...affectedSaved.map(o => deleteSavedOutfit(o.id)),
      ...affectedFavs.map(o => deleteFavourite(o.id)),
      ...affectedEvents.map((e: any) => deleteCalendarEvent(e.id)),
    ]);
  };

  // ── Loading states ────────────────────────────────────────────
  if (loading || !appReady) {
    return (
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={st.center}>
        <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={st.loadingIcon}>
          <Text style={{ fontSize: 32 }}>👗</Text>
        </LinearGradient>
        <ActivityIndicator size="small" color="#f8c0c8" style={{ marginTop: 20 }} />
        <Text style={st.loadingTxt}>Loading your wardrobe…</Text>
      </LinearGradient>
    );
  }

  // ── Style preferences (first time only) ──────────────────────
  if (showPrefs) {
    return <StylePreferencesScreen onComplete={handlePrefsComplete} />;
  }

  // ── Page router ───────────────────────────────────────────────
  switch (page) {
    case 'reset-password':
      return <ResetPasswordScreen accessToken={navData?.accessToken} refreshToken={navData?.refreshToken} onDone={() => { recoveryInProgress.current = false; setPage('welcome'); }} />;
    case 'welcome':
      return <WelcomeScreen onGetStarted={() => {
        // onGetStarted is called after successful login; user is set by onAuthStateChange
        // The user ref may not be updated yet — rely on the useEffect watcher above to
        // redirect to home/prefs once the auth state resolves.
      }} />;
    case 'home':
    case 'home:add':
      return <HomePage onNavigate={nav} clothingItems={items} updateClothingItem={updateItem} deleteClothingItem={deleteItem} bulkDeleteItems={bulkDeleteItems} favIds={favIds} onFavsChange={setFavIds} autoShowAdd={page === 'home:add'} />;
    case 'wardrobe':
      return <WardrobePage onNavigate={nav} clothingItems={items} persistedItemIds={wardrobeCanvas} onCanvasChange={setWardrobeCanvas} bgRemovedCache={bgRemovedCache} onBgRemovedCache={setBgRemovedCache} savedOutfits={savedOutfits} favOutfits={favOutfits} onSavedOutfitsChange={setSavedOutfits} />;
    case 'outfits':
      return <OutfitRecommendationsSwipe
        onNavigate={nav} clothingItems={items}
        persistedQueue={recoQueue} persistedIdx={recoIdx}
        persistedLiked={recoLiked} persistedPhase={recoPhase}
        onStateChange={(queue, idx, liked, phase) => {
          setRecoQueue(queue); setRecoIdx(idx);
          setRecoLiked(liked); setRecoPhase(phase);
        }}
        onFavAdded={(fav) => setFavOutfits(prev => [...prev, { ...fav, compositeImageUrl: undefined }])}
      />;
    case 'calendar':
      return <CalendarPage onNavigate={nav} outfitToSchedule={navData} clothingItems={items} persistedPlans={calPlans} onPlansChange={setCalPlans} />;
    case 'profile':
      return <ProfilePage
        onNavigate={nav} onLogout={handleLogout} clothingItems={items as any} favIds={favIds}
        savedOutfits={savedOutfits} onSavedOutfitsChange={setSavedOutfits}
        favOutfits={favOutfits} onFavOutfitsChange={setFavOutfits}
      />;
    case 'scan':
      return <ScanPage onNavigate={nav} />;
    case 'add-items':
      return (
        <AddItemsPage
          onNavigate={nav}
          addClothingItem={addItem}
          updateClothingItem={updateItem}
          deleteClothingItem={deleteItem}
          initialImageUri={navData?.imageUri}
          batchImageUris={navData?.batchImageUris}
          editItem={navData?.editItem}
        />
      );
    default:
      return <HomePage onNavigate={nav} clothingItems={items} updateClothingItem={updateItem} deleteClothingItem={deleteItem} bulkDeleteItems={bulkDeleteItems} favIds={favIds} onFavsChange={setFavIds} />;
  }
}

// ── Root with fonts + AuthProvider ───────────────────────────
export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  const onLayout = useCallback(async () => {
    if (fontsLoaded) await SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return (
      <LinearGradient colors={['#fff5f8','#ffffff']} style={st.center}>
        <ActivityIndicator size="large" color="#f8c0c8" />
      </LinearGradient>
    );
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <View style={st.root} onLayout={onLayout}>
          <StatusBar style="dark" />
          <AppInner />
        </View>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  root:       { flex: 1, backgroundColor: '#fff5f8' },
  center:     { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingIcon: {
    width: 80, height: 80, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4, shadowRadius: 16, elevation: 10,
  },
  loadingTxt: {
    marginTop: 10, fontSize: 14,
    fontFamily: 'PlusJakartaSans_500Medium', color: '#9ca3af',
  },
});

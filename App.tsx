import { useState, useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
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
  clearStylePrefsSeen, clearAllAppData,
} from './src/services/storage';
import { WelcomeScreen } from './src/components/WelcomeScreen';
import { StylePreferencesScreen } from './src/components/StylePreferencesScreen';
import { HomePage } from './src/components/HomePage';
import { WardrobePage } from './src/components/WardrobePage';
import { OutfitRecommendationsSwipe } from './src/components/OutfitRecommendationsSwipe';
import { CalendarPage } from './src/components/CalendarPage';
import { ProfilePage } from './src/components/ProfilePage';
import { ScanPage } from './src/components/ScanPage';
import { AddItemsPage } from './src/components/AddItemsPage';

SplashScreen.preventAutoHideAsync();

export interface ClothingItem {
  id: string; name: string; category: string;
  subCategory?: string; image: string; colors?: string[];
  seasons?: string[]; occasions?: string[]; notes?: string;
}

const SAMPLE_ITEMS: ClothingItem[] = [
  { id:'1', name:'White Linen Blouse',  category:'Tops',    image:'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=400', colors:['White'],        seasons:['Spring','Summer'] },
  { id:'2', name:'Blue Denim Jeans',    category:'Bottoms', image:'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400', colors:['Blue'],         seasons:['All'] },
  { id:'3', name:'Floral Summer Dress', category:'Dresses', image:'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=400', colors:['Pink','White'], seasons:['Summer'] },
  { id:'4', name:'Classic Sneakers',    category:'Shoes',   image:'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400', colors:['White'],        seasons:['Spring','Summer'] },
  { id:'5', name:'Leather Jacket',      category:'Tops',    image:'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400', colors:['Black'],        seasons:['Autumn','Winter'] },
  { id:'6', name:'Pink Handbag',        category:'Bags',    image:'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400', colors:['Pink'],         seasons:['All'] },
];

// ─────────────────────────────────────────────────────────────
function AppInner() {
  const { user, loading, signOut } = useAuth();

  const [page, setPage]         = useState<string>('welcome');
  const [navData, setNavData]   = useState<any>(null);
  const [appReady, setAppReady] = useState(false);   // true once we've checked storage
  const [showPrefs, setShowPrefs] = useState(false);
  const [items, setItems]       = useState<ClothingItem[]>(SAMPLE_ITEMS);

  const prevUserRef = useRef<typeof user>(null);

  // ── On mount: restore session state from storage ─────────────
  useEffect(() => {
    if (loading) return; // wait for Supabase auth to resolve first

    const bootstrap = async () => {
      if (user) {
        // User is already logged in (session was persisted by Supabase + AsyncStorage)
        const alreadySeenPrefs = await hasSeenStylePrefs();
        if (!alreadySeenPrefs) {
          // First time logging in on this device — show style prefs
          setShowPrefs(true);
        } else {
          setPage('home');
        }
      } else {
        // No session → show welcome/login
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
      // Just logged out → go to welcome
      setPage('welcome');
      setShowPrefs(false);
    } else if (!prev && user) {
      // Just logged in → check if they've seen style prefs
      hasSeenStylePrefs().then(seen => {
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
        await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        // After email confirmation, type === 'signup' → show prefs if not seen
        if (type === 'signup') {
          const seen = await hasSeenStylePrefs();
          if (!seen) setShowPrefs(true);
          else setPage('home');
        } else {
          setPage('home');
        }
      }
    };
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    Linking.getInitialURL().then(url => { if (url) handleUrl(url); });
    return () => sub.remove();
  }, []);

  // ── Style prefs completed ────────────────────────────────────
  const handlePrefsComplete = async () => {
    await markStylePrefsSeen();   // never show again for this user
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
  const updateItem = (u: ClothingItem) => setItems(p => p.map(i => i.id === u.id ? u : i));
  const deleteItem = (id: string)      => setItems(p => p.filter(i => i.id !== id));
  const addItem    = (item: Omit<ClothingItem,'id'>) =>
    setItems(p => [{ ...item, id: Date.now().toString() }, ...p]);

  // ── Loading states ────────────────────────────────────────────
  if (loading || !appReady) {
    return (
      <View style={st.center}>
        <ActivityIndicator size="large" color="#f8c0c8" />
      </View>
    );
  }

  // ── Style preferences (first time only) ──────────────────────
  if (showPrefs) {
    return <StylePreferencesScreen onComplete={handlePrefsComplete} />;
  }

  // ── Page router ───────────────────────────────────────────────
  switch (page) {
    case 'welcome':
      return <WelcomeScreen onGetStarted={() => {
        // onGetStarted is called after successful login
        // bootstrap useEffect will handle showing prefs if needed
        hasSeenStylePrefs().then(seen => {
          if (!seen) setShowPrefs(true);
          else setPage('home');
        });
      }} />;
    case 'home':
      return <HomePage onNavigate={nav} clothingItems={items} updateClothingItem={updateItem} deleteClothingItem={deleteItem} />;
    case 'wardrobe':
      return <WardrobePage onNavigate={nav} />;
    case 'outfits':
      return <OutfitRecommendationsSwipe onNavigate={nav} />;
    case 'calendar':
      return <CalendarPage onNavigate={nav} outfitToSchedule={navData} />;
    case 'profile':
      return <ProfilePage onNavigate={nav} onLogout={handleLogout} />;
    case 'scan':
      return <ScanPage onNavigate={nav} />;
    case 'add-items':
      return <AddItemsPage onNavigate={nav} addClothingItem={addItem} initialImageUri={navData?.imageUri} />;
    default:
      return <HomePage onNavigate={nav} clothingItems={items} updateClothingItem={updateItem} deleteClothingItem={deleteItem} />;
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
    <AuthProvider>
      <View style={st.root} onLayout={onLayout}>
        <StatusBar style="dark" />
        <AppInner />
      </View>
    </AuthProvider>
  );
}

const st = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#fff5f8' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

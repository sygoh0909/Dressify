import { useState, useCallback } from 'react';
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
  id: number;
  name: string;
  category: string;
  subCategory?: string;
  image: string;
  colors?: string[];
  seasons?: string[];
  occasions?: string[];
  notes?: string;
}

const SAMPLE_ITEMS: ClothingItem[] = [
  { id: 1, name: 'White Linen Blouse', category: 'Tops', image: 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=400', colors: ['White'], seasons: ['Spring', 'Summer'] },
  { id: 2, name: 'Blue Denim Jeans', category: 'Bottoms', image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400', colors: ['Blue'], seasons: ['All'] },
  { id: 3, name: 'Floral Summer Dress', category: 'Dresses', image: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=400', colors: ['Pink', 'White'], seasons: ['Summer'] },
  { id: 4, name: 'Classic Sneakers', category: 'Shoes', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400', colors: ['White'], seasons: ['Spring', 'Summer'] },
  { id: 5, name: 'Leather Jacket', category: 'Tops', image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400', colors: ['Black'], seasons: ['Autumn', 'Winter'] },
  { id: 6, name: 'Pink Handbag', category: 'Bags', image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400', colors: ['Pink'], seasons: ['All'] },
];

export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  const [currentPage, setCurrentPage] = useState<string>('welcome');
  const [navData, setNavData] = useState<any>(null);
  const [clothingItems, setClothingItems] = useState<ClothingItem[]>(SAMPLE_ITEMS);
  const [showPreferences, setShowPreferences] = useState(false);

  const onLayoutRootView = useCallback(async () => {
    if (fontsLoaded) await SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#f8c0c8" />
      </View>
    );
  }

  const navigate = (page: string, data?: any) => {
    setNavData(data || null);
    setCurrentPage(page);
  };

  const updateClothingItem = (updated: ClothingItem) =>
    setClothingItems(prev => prev.map(i => i.id === updated.id ? updated : i));

  const deleteClothingItem = (id: number) =>
    setClothingItems(prev => prev.filter(i => i.id !== id));

  const addClothingItem = (item: Omit<ClothingItem, 'id'>) =>
    setClothingItems(prev => [{ ...item, id: Date.now() }, ...prev]);

  const renderPage = () => {
    if (showPreferences) {
      return (
        <StylePreferencesScreen
          onComplete={() => { setShowPreferences(false); setCurrentPage('home'); }}
        />
      );
    }
    switch (currentPage) {
      case 'welcome':
        return (
          <WelcomeScreen
            onGetStarted={() => setShowPreferences(true)}
          />
        );
      case 'home':
        return (
          <HomePage
            onNavigate={navigate}
            clothingItems={clothingItems}
            updateClothingItem={updateClothingItem}
            deleteClothingItem={deleteClothingItem}
          />
        );
      case 'wardrobe':
        return <WardrobePage onNavigate={navigate} />;
      case 'outfits':
        return <OutfitRecommendationsSwipe onNavigate={navigate} />;
      case 'calendar':
        return <CalendarPage onNavigate={navigate} outfitToSchedule={navData} />;
      case 'profile':
        return <ProfilePage onNavigate={navigate} />;
      case 'scan':
        return <ScanPage onNavigate={navigate} />;
      case 'add-items':
        return <AddItemsPage onNavigate={navigate} addClothingItem={addClothingItem} />;
      default:
        return <HomePage onNavigate={navigate} clothingItems={clothingItems} updateClothingItem={updateClothingItem} deleteClothingItem={deleteClothingItem} />;
    }
  };

  return (
    <View style={styles.container} onLayout={onLayoutRootView}>
      <StatusBar style="dark" />
      {renderPage()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff5f8' },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff5f8' },
});

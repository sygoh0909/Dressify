import { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Modal, Pressable, SafeAreaView, Image, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, ChevronRight, Plus, Heart, Sparkles, X, Eye } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import { getSavedOutfits, getFavourites } from '../services/api';
import type { SavedOutfit } from '../services/api';
import type { ClothingItem } from '../../App';

interface CalendarPageProps {
  onNavigate: (page: string, data?: any) => void;
  outfitToSchedule?: any;
  clothingItems?: ClothingItem[];
}

interface OutfitPlan { date: string; outfitName: string; outfitType: 'saved' | 'favorite'; itemIds?: string[]; }

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_LABELS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today = new Date();
const todayKey = dateKey(today);

export function CalendarPage({ onNavigate, outfitToSchedule, clothingItems = [] }: CalendarPageProps) {
  const [current, setCurrent] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [plans, setPlans] = useState<OutfitPlan[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(todayKey);
  const [showPicker, setShowPicker] = useState(false);
  const [tab, setTab] = useState<'saved' | 'favorite'>('saved');
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);
  const [favOutfits, setFavOutfits] = useState<SavedOutfit[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailOutfit, setDetailOutfit] = useState<OutfitPlan | null>(null);

  useEffect(() => {
    Promise.all([getSavedOutfits(), getFavourites()])
      .then(([s, f]) => { setSavedOutfits(s); setFavOutfits(f); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Auto-open picker if an outfit was passed in to schedule
  useEffect(() => {
    if (outfitToSchedule && selectedDate) {
      const name = outfitToSchedule.name ?? outfitToSchedule.outfitName ?? 'My Outfit';
      const itemIds = outfitToSchedule.itemIds ?? [];
      setPlans(p => {
        const filtered = p.filter(x => x.date !== selectedDate);
        return [...filtered, { date: selectedDate, outfitName: name, outfitType: 'favorite', itemIds }];
      });
    }
  }, [outfitToSchedule]);

  const year = current.getFullYear();
  const month = current.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const prevMonth = () => setCurrent(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrent(new Date(year, month + 1, 1));

  const planForDate = (key: string) => plans.find(p => p.date === key);

  const assignOutfit = (outfit: SavedOutfit, type: 'saved' | 'favorite') => {
    if (!selectedDate) return;
    setPlans(p => {
      const filtered = p.filter(x => x.date !== selectedDate);
      return [...filtered, { date: selectedDate, outfitName: outfit.name, outfitType: type, itemIds: outfit.itemIds }];
    });
    setShowPicker(false);
  };

  const removePlan = (date: string) => setPlans(p => p.filter(x => x.date !== date));

  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedPlan = selectedDate ? planForDate(selectedDate) : null;
  const selDateObj = selectedDate ? new Date(selectedDate + 'T00:00:00') : null;

  const getPieceItems = (plan: OutfitPlan): ClothingItem[] => {
    if (!plan.itemIds?.length) return [];
    return plan.itemIds.map(id => clothingItems.find(i => i.id === id)).filter(Boolean) as ClothingItem[];
  };

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.header}>
          <View style={{ width: 40 }} />
          <Text style={s.headerTitle}>Outfit Calendar</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Calendar card */}
          <View style={s.calCard}>
            <View style={s.monthNav}>
              <TouchableOpacity onPress={prevMonth} style={s.navBtn} hitSlop={8}>
                <ChevronLeft size={20} color="#374151" />
              </TouchableOpacity>
              <Text style={s.monthTitle}>{MONTH_NAMES[month]} {year}</Text>
              <TouchableOpacity onPress={nextMonth} style={s.navBtn} hitSlop={8}>
                <ChevronRight size={20} color="#374151" />
              </TouchableOpacity>
            </View>

            <View style={s.dayLabels}>
              {DAY_LABELS.map(d => (
                <Text key={d} style={s.dayLabel}>{d}</Text>
              ))}
            </View>

            <View style={s.grid}>
              {cells.map((day, i) => {
                if (!day) return <View key={`e-${i}`} style={s.cell} />;
                const key = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
                const plan = planForDate(key);
                const isToday = key === todayKey;
                const isSel = key === selectedDate;
                return (
                  <TouchableOpacity key={key} style={s.cell} onPress={() => setSelectedDate(key)} activeOpacity={0.8}>
                    {isSel ? (
                      <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={s.dayCircleActive}>
                        <Text style={s.dayNumActive}>{day}</Text>
                      </LinearGradient>
                    ) : isToday ? (
                      <View style={s.dayCircleToday}>
                        <Text style={s.dayNumToday}>{day}</Text>
                      </View>
                    ) : (
                      <View style={s.dayCircle}>
                        <Text style={s.dayNum}>{day}</Text>
                      </View>
                    )}
                    {plan && (
                      <View style={[s.planDot, { backgroundColor: plan.outfitType === 'saved' ? '#a8d8ea' : '#f8c0c8' }]} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Selected date detail */}
          {selectedDate && (
            <View style={s.detailCard}>
              <View style={s.detailHeader}>
                <Text style={s.detailDate}>
                  {selDateObj ? selDateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : ''}
                </Text>
                <TouchableOpacity onPress={() => setShowPicker(true)} style={s.addBtn} activeOpacity={0.85}>
                  <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.addBtnInner}>
                    <Plus size={16} color="white" />
                    <Text style={s.addBtnTxt}>Plan Outfit</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {selectedPlan ? (
                <View>
                  <LinearGradient
                    colors={selectedPlan.outfitType === 'saved' ? ['#e0f3ff', '#e0f3ff'] : ['#fde8ed', '#fde8ed']}
                    style={s.planCard}
                  >
                    {selectedPlan.outfitType === 'saved'
                      ? <Sparkles size={18} color="#a8d8ea" />
                      : <Heart size={18} color="#f8c0c8" fill="#f8c0c8" />}
                    <View style={{ flex: 1 }}>
                      <Text style={s.planName}>{selectedPlan.outfitName}</Text>
                      <Text style={s.planType}>{selectedPlan.outfitType === 'saved' ? 'Saved Outfit' : 'Favourite'}</Text>
                    </View>
                    <TouchableOpacity onPress={() => setDetailOutfit(selectedPlan)} hitSlop={8} style={{ marginRight: 8 }}>
                      <Eye size={18} color="#a8d8ea" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => removePlan(selectedDate)} hitSlop={8}>
                      <X size={18} color="#9ca3af" />
                    </TouchableOpacity>
                  </LinearGradient>

                  {/* Piece thumbnails */}
                  {getPieceItems(selectedPlan).length > 0 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                      {getPieceItems(selectedPlan).map(item => (
                        <View key={item.id} style={s.pieceThumb}>
                          <Image source={{ uri: item.image }} style={s.pieceThumbImg} resizeMode="cover" />
                          <Text style={s.pieceThumbName} numberOfLines={1}>{item.name}</Text>
                        </View>
                      ))}
                    </ScrollView>
                  )}
                </View>
              ) : (
                <View style={s.emptyDay}>
                  <Text style={s.emptyDayEmoji}>👗</Text>
                  <Text style={s.emptyDayTxt}>No outfit planned for this day</Text>
                </View>
              )}
            </View>
          )}

          {/* Upcoming planned */}
          {plans.length > 0 && (
            <View style={s.upcomingCard}>
              <Text style={s.upcomingTitle}>Upcoming Outfits</Text>
              {plans.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5).map(p => {
                const d = new Date(p.date + 'T00:00:00');
                return (
                  <TouchableOpacity key={p.date} style={s.upcomingRow} onPress={() => setDetailOutfit(p)} activeOpacity={0.8}>
                    <LinearGradient colors={p.outfitType === 'saved' ? ['#a8d8ea', '#a8d8ea'] : ['#f8c0c8', '#f8c0c8']} style={s.upcomingDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.upcomingName}>{p.outfitName}</Text>
                      <Text style={s.upcomingDate}>{d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</Text>
                    </View>
                    <Eye size={15} color="#a8d8ea" style={{ marginRight: 8 }} />
                    <TouchableOpacity onPress={() => removePlan(p.date)} hitSlop={8}>
                      <X size={16} color="#9ca3af" />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={{ height: 100 }} />
        </ScrollView>

        <BottomNavigation currentPage="calendar" onNavigate={onNavigate} />

        {/* Outfit picker modal */}
        <Modal visible={showPicker} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowPicker(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <Text style={s.sheetTitle}>Choose an Outfit</Text>

              <View style={s.tabRow}>
                {(['saved', 'favorite'] as const).map(t => (
                  <TouchableOpacity key={t} onPress={() => setTab(t)} style={{ flex: 1 }} activeOpacity={0.8}>
                    {tab === t ? (
                      <LinearGradient colors={t === 'saved' ? ['#a8d8ea', '#a8d8ea'] : ['#f8c0c8', '#f8c0c8']} style={s.tabActive}>
                        <Text style={s.tabTxtActive}>{t === 'saved' ? '✨ Mix & Match' : '❤️ Favourites'}</Text>
                      </LinearGradient>
                    ) : (
                      <View style={s.tabInactive}>
                        <Text style={s.tabTxtInactive}>{t === 'saved' ? '✨ Mix & Match' : '❤️ Favourites'}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </View>

              {loading ? (
                <ActivityIndicator color="#f8c0c8" style={{ marginTop: 20 }} />
              ) : (
                <ScrollView style={s.outfitList} showsVerticalScrollIndicator={false}>
                  {(tab === 'saved' ? savedOutfits : favOutfits).map(o => (
                    <TouchableOpacity key={o.id} onPress={() => assignOutfit(o, tab)} style={s.outfitRow} activeOpacity={0.8}>
                      <LinearGradient colors={tab === 'saved' ? ['#e0f3ff', '#e0f3ff'] : ['#fde8ed', '#fde8ed']} style={s.outfitIcon}>
                        {tab === 'saved' ? <Sparkles size={16} color="#a8d8ea" /> : <Heart size={16} color="#f8c0c8" fill="#f8c0c8" />}
                      </LinearGradient>
                      <Text style={s.outfitName}>{o.name}</Text>
                      <ChevronRight size={16} color="#9ca3af" />
                    </TouchableOpacity>
                  ))}
                  {(tab === 'saved' ? savedOutfits : favOutfits).length === 0 && (
                    <Text style={{ textAlign: 'center', color: '#9ca3af', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, paddingVertical: 20 }}>
                      No {tab === 'saved' ? 'saved outfits' : 'favourites'} yet
                    </Text>
                  )}
                </ScrollView>
              )}
            </Pressable>
          </Pressable>
        </Modal>

        {/* Outfit detail modal */}
        <Modal visible={!!detailOutfit} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setDetailOutfit(null)}>
            <Pressable style={[s.sheet, { maxHeight: '80%' }]} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <Text style={s.sheetTitle}>{detailOutfit?.outfitName}</Text>
                <TouchableOpacity onPress={() => setDetailOutfit(null)} style={{ padding: 8, borderRadius: 20, backgroundColor: '#f3f4f6' }} hitSlop={8}>
                  <X size={20} color="#374151" />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false}>
                {detailOutfit && getPieceItems(detailOutfit).length > 0 ? (
                  <View style={{ gap: 12 }}>
                    <Text style={{ fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginBottom: 4 }}>
                      {getPieceItems(detailOutfit).length} piece{getPieceItems(detailOutfit).length !== 1 ? 's' : ''} in this outfit
                    </Text>
                    {getPieceItems(detailOutfit).map(item => (
                      <View key={item.id} style={s.detailPieceRow}>
                        <Image source={{ uri: item.image }} style={s.detailPieceImg} resizeMode="cover" />
                        <View style={{ flex: 1 }}>
                          <Text style={s.detailPieceName}>{item.name}</Text>
                          <Text style={s.detailPieceCat}>{item.category}{item.subCategory ? ` · ${item.subCategory}` : ''}</Text>
                          {item.colors?.length ? <Text style={s.detailPieceCat}>{item.colors.join(', ')}</Text> : null}
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={{ alignItems: 'center', paddingVertical: 32, gap: 8 }}>
                    <Text style={{ fontSize: 36 }}>👗</Text>
                    <Text style={{ fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af' }}>
                      No piece details available for this outfit
                    </Text>
                  </View>
                )}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: { backgroundColor: 'white', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2 },
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  calCard: { backgroundColor: 'white', margin: 16, borderRadius: 20, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 4 },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  navBtn: { padding: 8, borderRadius: 10, backgroundColor: '#f3f4f6' },
  monthTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  dayLabels: { flexDirection: 'row', marginBottom: 8 },
  dayLabel: { flex: 1, textAlign: 'center', fontSize: 11, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#9ca3af' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', alignItems: 'center', paddingVertical: 4 },
  dayCircle: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  dayCircleActive: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dayCircleToday: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#f8c0c8' },
  dayNum: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#374151' },
  dayNumActive: { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  dayNumToday: { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: '#f8c0c8' },
  planDot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  detailCard: { backgroundColor: 'white', marginHorizontal: 16, marginBottom: 16, borderRadius: 20, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 4 },
  detailHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  detailDate: { fontSize: 15, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', flex: 1 },
  addBtn: {},
  addBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100 },
  addBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  planCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 14 },
  planName: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151' },
  planType: { fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginTop: 2 },
  pieceThumb: { width: 70, marginRight: 10, alignItems: 'center' },
  pieceThumbImg: { width: 70, height: 70, borderRadius: 12, backgroundColor: '#f3f4f6' },
  pieceThumbName: { fontSize: 10, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', marginTop: 4, textAlign: 'center' },
  emptyDay: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyDayEmoji: { fontSize: 36 },
  emptyDayTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af' },
  upcomingCard: { backgroundColor: 'white', marginHorizontal: 16, marginBottom: 16, borderRadius: 20, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 4 },
  upcomingTitle: { fontSize: 16, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 14 },
  upcomingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  upcomingDot: { width: 10, height: 10, borderRadius: 5 },
  upcomingName: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151' },
  upcomingDate: { fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginTop: 2 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48, maxHeight: '70%' },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827', marginBottom: 16 },
  tabRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  tabActive: { borderRadius: 100, paddingVertical: 10, alignItems: 'center' },
  tabInactive: { borderRadius: 100, paddingVertical: 10, alignItems: 'center', backgroundColor: '#f3f4f6' },
  tabTxtActive: { fontSize: 13, fontFamily: 'PlusJakartaSans_700Bold', color: 'white' },
  tabTxtInactive: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#6b7280' },
  outfitList: { maxHeight: 260 },
  outfitRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  outfitIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  outfitName: { flex: 1, fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  detailPieceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  detailPieceImg: { width: 60, height: 60, borderRadius: 12, backgroundColor: '#f3f4f6' },
  detailPieceName: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151' },
  detailPieceCat: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginTop: 2 },
});

import { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Modal, Pressable, Image, ActivityIndicator, Platform, StatusBar,
} from 'react-native';
import { crossAlert } from '../services/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, ChevronRight, Plus, Heart, Sparkles, X } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';
import { getSavedOutfits, getFavourites, scheduleOutfit, getCalendarEvents, deleteCalendarEvent } from '../services/api';
import type { SavedOutfit } from '../services/api';
import type { ClothingItem } from '../../App';
import { scheduleOutfitReminder, cancelOutfitReminder } from '../services/notifications';

interface CalendarPageProps {
  onNavigate: (page: string, data?: any) => void;
  outfitToSchedule?: any;
  clothingItems?: ClothingItem[];
  persistedPlans?: OutfitPlan[];
  onPlansChange?: (plans: OutfitPlan[]) => void;
}

interface OutfitPlan { id?: string; date: string; outfitName: string; outfitType: 'saved' | 'favorite'; itemIds?: string[]; }

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_LABELS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today = new Date();
const todayKey = dateKey(today);

function planKey(p: OutfitPlan): string {
  return `${p.date}|${[...(p.itemIds ?? [])].sort().join(',')}`;
}

export function CalendarPage({ onNavigate, outfitToSchedule, clothingItems = [], persistedPlans = [], onPlansChange }: CalendarPageProps) {
  const [current, setCurrent] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [plans, setPlansLocal] = useState<OutfitPlan[]>(persistedPlans);
  const [selectedDate, setSelectedDate] = useState<string | null>(todayKey);
  const [showPicker, setShowPicker] = useState(false);
  const [tab, setTab] = useState<'saved' | 'favorite'>('saved');
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);
  const [favOutfits, setFavOutfits] = useState<SavedOutfit[]>([]);
  const [loading, setLoading] = useState(true);
  const scheduledRef = useRef(false);

  const setPlans: typeof setPlansLocal = (next) => setPlansLocal(next);

  // Sync plans to parent whenever they change
  useEffect(() => {
    onPlansChange?.(plans);
  }, [plans]);

  // Load saved outfits, favourites, and calendar events from backend on mount
  useEffect(() => {
    Promise.all([getSavedOutfits(), getFavourites(), getCalendarEvents()])
      .then(([s, f, events]) => {
        setSavedOutfits(s);
        setFavOutfits(f);
        if (events.length > 0) {
          const loaded: OutfitPlan[] = events.map((e: any) => ({
            id: e.id,
            date: e.date,
            outfitName: e.outfitName,
            outfitType: e.outfitType as 'saved' | 'favorite',
            itemIds: e.itemIds ?? [],
          }));
          // Merge with any optimistic plan that was already added
          setPlansLocal(current => {
            const loadedKeys = new Set(loaded.map(planKey));
            const optimistic = current.filter(p => !p.id && !loadedKeys.has(planKey(p)));
            return [...loaded, ...optimistic];
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Auto-assign outfit if routed in from another screen (e.g. from recommendations or mix & match)
  useEffect(() => {
    if (!outfitToSchedule || scheduledRef.current) return;
    scheduledRef.current = true;

    const name = outfitToSchedule.name ?? outfitToSchedule.outfitName ?? 'My Outfit';
    const itemIds: string[] = outfitToSchedule.itemIds ?? [];
    const targetDate: string = outfitToSchedule.selectedDate ?? todayKey;
    const type: 'saved' | 'favorite' = outfitToSchedule.outfitType === 'saved' ? 'saved' : 'favorite';

    const [y, m] = targetDate.split('-').map(Number);
    setCurrent(new Date(y, m - 1, 1));
    setSelectedDate(targetDate);

    const incomingSorted = [...itemIds].sort().join(',');

    // Check for duplicates before persisting
    let blocked = false;
    setPlansLocal(prev => {
      const existingOnDate = prev.filter(x => x.date === targetDate);
      const alreadyExists = existingOnDate.some(x => [...(x.itemIds ?? [])].sort().join(',') === incomingSorted);
      if (alreadyExists) {
        blocked = true;
        setTimeout(() => crossAlert('Already scheduled', 'This outfit is already on your calendar for this date.'), 100);
        return prev;
      }
      if (existingOnDate.length >= 2) {
        blocked = true;
        setTimeout(() => crossAlert('Day is full', 'You can only plan up to 2 outfits per day.'), 100);
        return prev;
      }
      return [...prev, { date: targetDate, outfitName: name, outfitType: type, itemIds }];
    });

    // Only persist if not blocked
    if (!blocked) {
      scheduleOutfit({ date: targetDate, outfitName: name, outfitType: type, itemIds })
        .then(saved => {
          setPlansLocal(prev => prev.map(p =>
            !p.id && p.date === targetDate && [...(p.itemIds ?? [])].sort().join(',') === incomingSorted
              ? { ...p, id: saved.id }
              : p
          ));
          scheduleOutfitReminder(saved.id, targetDate, name);
        })
        .catch(() => {});
    }
  }, [outfitToSchedule]);

  const year = current.getFullYear();
  const month = current.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const prevMonth = () => setCurrent(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrent(new Date(year, month + 1, 1));

  const plansForDate = (key: string) => plans.filter(p => p.date === key);

  const assignOutfit = (outfit: SavedOutfit, type: 'saved' | 'favorite') => {
    if (!selectedDate) return;
    const incomingSorted = [...(outfit.itemIds ?? [])].sort().join(',');
    const date = selectedDate;

    let blocked = false;
    setPlansLocal(prev => {
      const existingOnDate = prev.filter(x => x.date === date);
      const alreadyExists = existingOnDate.some(x => [...(x.itemIds ?? [])].sort().join(',') === incomingSorted);
      if (alreadyExists) {
        blocked = true;
        setTimeout(() => crossAlert('Already scheduled', 'This outfit is already on your calendar for this date.'), 100);
        return prev;
      }
      if (existingOnDate.length >= 2) {
        blocked = true;
        setTimeout(() => crossAlert('Day is full', 'You can only plan up to 2 outfits per day.'), 100);
        return prev;
      }
      return [...prev, { date, outfitName: outfit.name, outfitType: type, itemIds: outfit.itemIds }];
    });

    if (!blocked) {
      scheduleOutfit({ date, outfitName: outfit.name, outfitType: type, itemIds: outfit.itemIds })
        .then(saved => {
          setPlansLocal(prev => prev.map(p =>
            !p.id && p.date === date && [...(p.itemIds ?? [])].sort().join(',') === incomingSorted
              ? { ...p, id: saved.id }
              : p
          ));
          scheduleOutfitReminder(saved.id, date, outfit.name);
        })
        .catch(() => {});
    }
    setShowPicker(false);
  };

  const removePlan = (planToRemove: OutfitPlan) => {
    if (planToRemove.id) {
      deleteCalendarEvent(planToRemove.id).catch(() => {});
      cancelOutfitReminder(planToRemove.id);
    }
    setPlansLocal(prev => prev.filter(x => x !== planToRemove));
  };

  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedPlans = selectedDate ? plansForDate(selectedDate) : [];
  const selDateObj = selectedDate ? new Date(selectedDate + 'T00:00:00') : null;

  const getPieceItems = (plan: OutfitPlan): ClothingItem[] => {
    if (!plan.itemIds?.length) return [];
    return plan.itemIds.map(id => clothingItems.find(i => i.id === id)).filter(Boolean) as ClothingItem[];
  };

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <View style={{ width: 36, height: 36 }} />
          <Text style={s.headerTitle}>Outfit Calendar</Text>
          <View style={{ width: 36, height: 36 }} />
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
                const dayPlans = plansForDate(key);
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
                    {dayPlans.length > 0 && (
                      <View style={{ flexDirection: 'row', gap: 2, marginTop: 2 }}>
                        {dayPlans.map((p, idx) => (
                          <View key={idx} style={[s.planDot, { backgroundColor: p.outfitType === 'saved' ? '#a8d8ea' : '#f8c0c8' }]} />
                        ))}
                      </View>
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
                {selectedPlans.length < 2 && (
                  <TouchableOpacity onPress={() => setShowPicker(true)} style={s.addBtn} activeOpacity={0.85}>
                    <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.addBtnInner}>
                      <Plus size={16} color="white" />
                      <Text style={s.addBtnTxt}>Plan Outfit</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                )}
              </View>

              {selectedPlans.length > 0 ? (
                <View style={{ gap: 10 }}>
                  {selectedPlans.map((plan, idx) => (
                    <View key={plan.id ?? idx}>
                      <LinearGradient
                        colors={plan.outfitType === 'saved' ? ['#e0f3ff', '#e0f3ff'] : ['#fde8ed', '#fde8ed']}
                        style={s.planCard}
                      >
                        {plan.outfitType === 'saved'
                          ? <Sparkles size={18} color="#a8d8ea" />
                          : <Heart size={18} color="#f8c0c8" fill="#f8c0c8" />}
                        <View style={{ flex: 1 }}>
                          <Text style={s.planName}>{plan.outfitName}</Text>
                          <Text style={s.planType}>{plan.outfitType === 'saved' ? 'Mix & Match' : 'Recommendation'}</Text>
                        </View>
                        <TouchableOpacity onPress={() => removePlan(plan)} hitSlop={8}>
                          <X size={18} color="#9ca3af" />
                        </TouchableOpacity>
                      </LinearGradient>

                      {/* Piece thumbnails */}
                      {getPieceItems(plan).length > 0 && (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                          {getPieceItems(plan).map(item => (
                            <View key={item.id} style={s.pieceThumb}>
                              <Image source={{ uri: item.image }} style={s.pieceThumbImg} resizeMode="cover" />
                              <Text style={s.pieceThumbName} numberOfLines={1}>{item.name}</Text>
                            </View>
                          ))}
                        </ScrollView>
                      )}
                    </View>
                  ))}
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
          {plans.filter(p => p.date >= todayKey).length > 0 && (
            <View style={s.upcomingCard}>
              <Text style={s.upcomingTitle}>Upcoming Outfits</Text>
              {[...plans].filter(p => p.date >= todayKey).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5).map((p, idx) => {
                const d = new Date(p.date + 'T00:00:00');
                return (
                  <View key={p.id ?? `${p.date}-${idx}`} style={s.upcomingRow}>
                    <LinearGradient colors={p.outfitType === 'saved' ? ['#a8d8ea', '#a8d8ea'] : ['#f8c0c8', '#f8c0c8']} style={s.upcomingDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.upcomingName}>{p.outfitName}</Text>
                      <Text style={s.upcomingDate}>{d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</Text>
                    </View>
                    <TouchableOpacity onPress={() => removePlan(p)} hitSlop={8}>
                      <X size={16} color="#9ca3af" />
                    </TouchableOpacity>
                  </View>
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
                        <Text style={s.tabTxtActive}>{t === 'saved' ? 'Mix & Match' : 'Favourites'}</Text>
                      </LinearGradient>
                    ) : (
                      <View style={s.tabInactive}>
                        <Text style={s.tabTxtInactive}>{t === 'saved' ? 'Mix & Match' : 'Favourites'}</Text>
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
  dayNum: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#374151', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  dayNumActive: { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: 'white', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  dayNumToday: { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold', color: '#f8c0c8', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  planDot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  detailCard: { backgroundColor: 'white', marginHorizontal: 16, marginBottom: 16, borderRadius: 20, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 4 },
  detailHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  detailDate: { fontSize: 15, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', flex: 1 },
  addBtn: {},
  addBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 100 },
  addBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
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
  tabTxtActive: { fontSize: 13, fontFamily: 'PlusJakartaSans_700Bold', color: 'white', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  tabTxtInactive: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#6b7280', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  outfitList: { maxHeight: 260 },
  outfitRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  outfitIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  outfitName: { flex: 1, fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
});

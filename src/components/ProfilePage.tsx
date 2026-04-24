import { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Switch, Modal, Pressable, SafeAreaView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Settings, User, Heart, Bell, Lock, HelpCircle, LogOut, ShoppingBag, Sparkles, X, Trash2 } from 'lucide-react-native';
import { BottomNavigation } from './BottomNavigation';

interface ProfilePageProps {
  onNavigate: (page: string) => void;
}

const initialSaved = [
  { id: 1, name: 'Summer Casual', type: 'saved' as const },
  { id: 2, name: 'Date Night Look', type: 'saved' as const },
  { id: 3, name: 'Office Ready', type: 'saved' as const },
  { id: 4, name: 'Beach Vibes', type: 'saved' as const },
  { id: 5, name: 'Winter Cozy', type: 'saved' as const },
];

const initialFavs = [
  { id: 6, name: 'Cool & Casual', type: 'favorite' as const },
  { id: 7, name: 'Party Ready', type: 'favorite' as const },
  { id: 8, name: 'Office Chic', type: 'favorite' as const },
  { id: 9, name: 'Street Style', type: 'favorite' as const },
  { id: 10, name: 'Date Night', type: 'favorite' as const },
];

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const [saved, setSaved] = useState(initialSaved);
  const [favs, setFavs] = useState(initialFavs);
  const [modal, setModal] = useState<'outfits' | 'favorites' | null>(null);
  const [notifOn, setNotifOn] = useState(true);

  const stats = [
    { Icon: ShoppingBag, label: 'Items', value: '127', color: '#f8c0c8', type: null },
    { Icon: Sparkles, label: 'Outfits', value: String(saved.length), color: '#a8d8ea', type: 'outfits' },
    { Icon: Heart, label: 'Favourites', value: String(favs.length), color: '#f8c0c8', type: 'favorites' },
  ];

  const settingsGroups = [
    {
      title: 'Preferences',
      items: [{ Icon: Bell, label: 'Notifications', toggle: true }],
    },
    {
      title: 'Account',
      items: [
        { Icon: User, label: 'Edit Profile', toggle: false },
        { Icon: Lock, label: 'Privacy', toggle: false },
      ],
    },
    {
      title: 'Support',
      items: [{ Icon: HelpCircle, label: 'Help Centre', toggle: false }],
    },
  ];

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>

        <View style={s.header}>
          <View style={{ width: 40 }} />
          <Text style={s.headerTitle}>Profile</Text>
          <TouchableOpacity style={s.iconBtn} hitSlop={8}>
            <Settings size={22} color="#374151" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

          {/* Avatar + name */}
          <View style={s.avatarSection}>
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={s.avatar}>
              <Text style={s.avatarEmoji}>👗</Text>
            </LinearGradient>
            <Text style={s.profileName}>Sy</Text>
            <Text style={s.profileEmail}>sy@dressify.app</Text>
            <TouchableOpacity style={s.editProfileBtn} activeOpacity={0.8}>
              <Text style={s.editProfileTxt}>Edit Profile</Text>
            </TouchableOpacity>
          </View>

          {/* Stats */}
          <View style={s.statsRow}>
            {stats.map(({ Icon, label, value, color, type }) => (
              <TouchableOpacity
                key={label}
                onPress={() => type ? setModal(type as any) : undefined}
                style={s.statCard}
                activeOpacity={type ? 0.8 : 1}
              >
                <View style={[s.statIcon, { backgroundColor: color + '33' }]}>
                  <Icon size={20} color={color} />
                </View>
                <Text style={s.statValue}>{value}</Text>
                <Text style={s.statLabel}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Settings groups */}
          {settingsGroups.map(group => (
            <View key={group.title} style={s.settingsGroup}>
              <Text style={s.groupTitle}>{group.title}</Text>
              <View style={s.groupCard}>
                {group.items.map(({ Icon, label, toggle }, idx) => (
                  <View key={label} style={[s.settingsRow, idx > 0 && s.settingsBorder]}>
                    <View style={s.settingsLeft}>
                      <View style={s.settingsIconWrap}>
                        <Icon size={18} color="#6b7280" />
                      </View>
                      <Text style={s.settingsLabel}>{label}</Text>
                    </View>
                    {toggle ? (
                      <Switch
                        value={notifOn}
                        onValueChange={setNotifOn}
                        trackColor={{ false: '#e5e7eb', true: '#f8c0c8' }}
                        thumbColor="white"
                      />
                    ) : (
                      <Text style={s.settingsChevron}>›</Text>
                    )}
                  </View>
                ))}
              </View>
            </View>
          ))}

          {/* Logout */}
          <TouchableOpacity onPress={() => onNavigate('welcome')} activeOpacity={0.85} style={{ marginTop: 8 }}>
            <View style={s.logoutBtn}>
              <LogOut size={18} color="#dc2626" />
              <Text style={s.logoutTxt}>Log Out</Text>
            </View>
          </TouchableOpacity>

          <View style={{ height: 100 }} />
        </ScrollView>

        <BottomNavigation currentPage="profile" onNavigate={onNavigate} />

        {/* Outfits / Favs modal */}
        <Modal visible={!!modal} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setModal(null)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <View style={s.sheetHeaderRow}>
                <Text style={s.sheetTitle}>{modal === 'outfits' ? '✨ Saved Outfits' : '❤️ Favourite Outfits'}</Text>
                <TouchableOpacity onPress={() => setModal(null)} style={s.sheetClose} hitSlop={8}>
                  <X size={22} color="#374151" />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
                {(modal === 'outfits' ? saved : favs).map(o => (
                  <View key={o.id} style={s.outfitRow}>
                    <LinearGradient colors={o.type === 'saved' ? ['#e0f3ff', '#e0f3ff'] : ['#fde8ed', '#fde8ed']} style={s.outfitIcon}>
                      {o.type === 'saved' ? <Sparkles size={16} color="#a8d8ea" /> : <Heart size={16} color="#f8c0c8" fill="#f8c0c8" />}
                    </LinearGradient>
                    <Text style={s.outfitName}>{o.name}</Text>
                    <TouchableOpacity
                      hitSlop={8}
                      onPress={() => {
                        if (modal === 'outfits') setSaved(p => p.filter(x => x.id !== o.id));
                        else setFavs(p => p.filter(x => x.id !== o.id));
                      }}
                    >
                      <Trash2 size={18} color="#dc2626" />
                    </TouchableOpacity>
                  </View>
                ))}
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
  iconBtn: { padding: 8, borderRadius: 10, backgroundColor: '#f3f4f6' },
  scroll: { paddingHorizontal: 16, paddingTop: 20 },
  avatarSection: { alignItems: 'center', marginBottom: 24, gap: 8 },
  avatar: { width: 90, height: 90, borderRadius: 45, alignItems: 'center', justifyContent: 'center', shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 8, marginBottom: 4 },
  avatarEmoji: { fontSize: 40 },
  profileName: { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  profileEmail: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
  editProfileBtn: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 100, borderWidth: 1.5, borderColor: '#f8c0c8', marginTop: 4 },
  editProfileTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#f8c0c8' },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  statCard: { flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 14, alignItems: 'center', gap: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
  statIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  statLabel: { fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
  settingsGroup: { marginBottom: 20 },
  groupTitle: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#9ca3af', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  groupCard: { backgroundColor: 'white', borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
  settingsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14 },
  settingsBorder: { borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  settingsLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingsIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' },
  settingsLabel: { fontSize: 15, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  settingsChevron: { fontSize: 20, color: '#9ca3af', lineHeight: 24 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#fef2f2', borderRadius: 14, paddingVertical: 16 },
  logoutTxt: { fontSize: 15, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#dc2626' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sheetTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  sheetClose: { padding: 8, borderRadius: 20, backgroundColor: '#f3f4f6' },
  outfitRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  outfitIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  outfitName: { flex: 1, fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
});

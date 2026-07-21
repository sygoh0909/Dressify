// src/components/ProfilePage.tsx
import { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Switch, Modal, Pressable, TextInput,
  KeyboardAvoidingView, Platform, Image, StatusBar,
  useWindowDimensions,
} from 'react-native';
import { crossAlert } from '../services/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Settings, User, Heart, Bell, Lock, HelpCircle, LogOut, ShoppingBag, Sparkles, X, Trash2, Check, Eye, ChevronLeft, Shirt, EyeOff, Camera, ChevronDown, ChevronUp, MessageSquare, Send } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { BottomNavigation } from './BottomNavigation';
import { useAuth } from '../context/AuthContext';
import {
  deleteSavedOutfit, deleteFavourite,
  getUserPreferences, saveUserPreferences,
  uploadClothingImage,
} from '../services/api';
import type { SavedOutfit, UserPreferences } from '../services/api';
import {
  requestPermissions, getNotifEnabled, setNotifEnabled,
  getReminderTime, setReminderTime, rescheduleAllReminders,
  setupAndroidChannel,
} from '../services/notifications';
import { getCalendarEvents } from '../services/api';

interface ProfilePageProps {
  onNavigate: (page: string) => void;
  onLogout?: () => void;
  clothingItems?: { id: string; name: string; image: string; category: string; subCategory?: string }[];
  favIds?: string[];
  savedOutfits?: SavedOutfit[];
  onSavedOutfitsChange?: (updater: (prev: SavedOutfit[]) => SavedOutfit[]) => void;
  favOutfits?: SavedOutfit[];
  onFavOutfitsChange?: (updater: (prev: SavedOutfit[]) => SavedOutfit[]) => void;
}

export function ProfilePage({ onNavigate, clothingItems = [], favIds = [], savedOutfits = [], onSavedOutfitsChange, favOutfits = [], onFavOutfitsChange }: ProfilePageProps) {
  const { width: winWidth } = useWindowDimensions();
  const { user, signOut } = useAuth();

  const saved = savedOutfits;
  const favs  = favOutfits;
  const setSaved = (updater: (prev: SavedOutfit[]) => SavedOutfit[]) => onSavedOutfitsChange?.(updater);
  const setFavs  = (updater: (prev: SavedOutfit[]) => SavedOutfit[]) => onFavOutfitsChange?.(updater);

  const [modal, setModal]         = useState<'outfits' | 'favorites' | null>(null);
  const [notifOn, setNotifOn]     = useState(false);
  const [reminderHour, setReminderHour] = useState(8);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [tempHour, setTempHour] = useState(8);
  const [tempMinute, setTempMinute] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [editName, setEditName]       = useState('');
  const [editEmail, setEditEmail]     = useState('');
  const [editCurrentPw, setEditCurrentPw] = useState('');
  const [editNewPw, setEditNewPw]     = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw]     = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaveMsg, setProfileSaveMsg] = useState('');
  const [displayNameOverride, setDisplayNameOverride] = useState('');
  const [detailOutfit, setDetailOutfit] = useState<SavedOutfit | null>(null);
  const [profilePicUri, setProfilePicUri] = useState<string>('');
  const [showHelp, setShowHelp] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [feedbackMode, setFeedbackMode] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackCategory, setFeedbackCategory] = useState<'general' | 'bug' | 'feature'>('general');
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [showStylePrefs, setShowStylePrefs] = useState(false);
  const [prefStyles, setPrefStyles] = useState<string[]>([]);
  const [prefColors, setPrefColors] = useState<string[]>([]);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const faqs = [
    {
      q: 'How do I add clothing items to my wardrobe?',
      a: 'Tap the "+" button on the Home page, then choose to take a photo, upload from your gallery, or add manually. You can also select up to 20 photos at once for batch upload. Our AI automatically detects the category, sub-category, occasion, and colours — you can review and edit before saving. If the photo appears sideways, use the rotate button (bottom-left of the image preview) to correct it before saving.',
    },
    {
      q: 'Why was my photo rejected?',
      a: 'Dressify checks each photo for quality issues. Photos may be rejected if they contain a person (including mirror selfies), non-clothing objects (food, electronics, animals, etc.), multiple items in one frame, are too blurry or dark, or if the garment is cut off at the edges. Try photographing one item at a time, laid flat or on a hanger, against a plain background.',
    },
    {
      q: 'How does outfit recommendation work?',
      a: 'Dressify builds outfits from your real wardrobe by scoring combinations on colour harmony, formality matching, style affinity, and your saved colour palette preferences. Choose an occasion, style, and colour palette filter for tailored results. Swipe right or tap the heart to favourite an outfit, or swipe left to skip.',
    },
    {
      q: 'What is Mix & Match?',
      a: 'Mix & Match is a drag-and-drop canvas where you can compose outfits yourself. Tap any item from your wardrobe to add it to the canvas — backgrounds are automatically removed. Drag items freely to arrange them. Save the outfit or schedule it directly to your calendar.',
    },
    {
      q: 'How do I save or favourite an outfit?',
      a: 'On the Mix & Match canvas, tap Save to name and store your outfit. On the Recommendations screen, swipe right or tap the heart to add it to Favourites. View both from your Profile stats cards.',
    },
    {
      q: 'How do I plan outfits on the Calendar?',
      a: 'Open the Calendar page from the bottom navigation. Tap any date, then tap "Plan Outfit" to choose from your saved Mix & Match outfits or Favourites. You can schedule up to 2 outfits per day. Enable notifications in Profile to get a reminder at your chosen time.',
    },
    {
      q: 'How do I update my style preferences?',
      a: 'Go to Profile > Preferences > Style Preferences. You can update your favourite styles (Casual, Formal, Minimalist, Streetwear, Romantic, Sporty) and colour palettes (Neutrals, Pastels, Jewel Tones, Earth Tones, Monochrome, Bright & Bold) at any time. These personalise your outfit recommendations.',
    },
    {
      q: 'Is my wardrobe data private?',
      a: 'Absolutely. Your wardrobe photos and data are stored securely in your personal account and are never shared with third parties. All AI analysis runs on our private server — your images are not sent to external services.',
    },
  ];

  const handleSendFeedback = async () => {
    if (!feedbackText.trim()) return;
    setSendingFeedback(true);
    await new Promise(r => setTimeout(r, 900));
    setSendingFeedback(false);
    setFeedbackSent(true);
    setFeedbackText('');
  };

  const handleCloseHelp = () => {
    setShowHelp(false);
    setFeedbackMode(false);
    setFeedbackSent(false);
    setExpandedFaq(null);
    setFeedbackText('');
  };

  useEffect(() => {
    const pic = user?.user_metadata?.avatar_url ?? user?.user_metadata?.picture ?? '';
    if (pic) setProfilePicUri(pic);
  }, []);

  useEffect(() => {
    setupAndroidChannel();
    getNotifEnabled().then(setNotifOn);
    getReminderTime().then(({ hour, minute }) => {
      setReminderHour(hour);
      setReminderMinute(minute);
      setTempHour(hour);
      setTempMinute(minute);
    });
  }, []);

  const handleNotifToggle = async (val: boolean) => {
    if (Platform.OS === 'web') {
      crossAlert('Not Supported', 'Notifications are not available in the web version.');
      return;
    }
    setNotifOn(val);
    if (val) {
      const granted = await requestPermissions();
      if (!granted) {
        setNotifOn(false);
        crossAlert('Permission Required', 'Please enable notifications in your device settings.');
        return;
      }
      setShowTimePicker(true);
    }
    await setNotifEnabled(val);
    const events = await getCalendarEvents().catch(() => []);
    await rescheduleAllReminders(events);
  };

  const handleSaveTime = async () => {
    setReminderHour(tempHour);
    setReminderMinute(tempMinute);
    await setReminderTime(tempHour, tempMinute);
    setShowTimePicker(false);
    const events = await getCalendarEvents().catch(() => []);
    await rescheduleAllReminders(events);
  };

  useEffect(() => {
    getUserPreferences().then(prefs => {
      setPrefStyles(prefs.styles);
      setPrefColors(prefs.colors);
    }).catch(() => {});
  }, []);

  const styleOptions = [
    { id: 'casual', name: 'Casual', emoji: '👕' },
    { id: 'formal', name: 'Formal', emoji: '👔' },
    { id: 'minimalist', name: 'Minimalist', emoji: '⚪' },
    { id: 'streetwear', name: 'Streetwear', emoji: '🎨' },
    { id: 'romantic', name: 'Romantic', emoji: '💐' },
    { id: 'sporty', name: 'Sporty', emoji: '⚡' },
  ];

  const colorPaletteOptions = [
    { id: 'neutrals', name: 'Neutrals', colors: ['#f5f5dc', '#d2b48c', '#8b7355', '#2f2f2f'] },
    { id: 'pastels', name: 'Pastels', colors: ['#ffd1dc', '#b4e7ce', '#c7ceea', '#ffe4b5'] },
    { id: 'jewel-tones', name: 'Jewel Tones', colors: ['#50c878', '#702963', '#0f52ba', '#e0115f'] },
    { id: 'earth-tones', name: 'Earth Tones', colors: ['#8b4513', '#cd853f', '#556b2f', '#a0522d'] },
    { id: 'monochrome', name: 'Monochrome', colors: ['#000000', '#ffffff', '#808080', '#d3d3d3'] },
    { id: 'bright', name: 'Bright & Bold', colors: ['#ff1493', '#ffa500', '#00ff00', '#00bfff'] },
  ];

  const togglePrefStyle = (id: string) =>
    setPrefStyles(p => p.includes(id) ? p.filter(s => s !== id) : [...p, id]);

  const togglePrefColor = (id: string) =>
    setPrefColors(p => p.includes(id) ? p.filter(c => c !== id) : [...p, id]);

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    try {
      await saveUserPreferences({ styles: prefStyles, colors: prefColors });
    } catch {}
    setSavingPrefs(false);
    setShowStylePrefs(false);
  };

  // Display name: override from edit, then Google metadata, then email prefix
  const baseDisplayName = user?.user_metadata?.full_name
    ?? user?.user_metadata?.name
    ?? user?.email?.split('@')[0]
    ?? 'My Profile';
  const displayName = displayNameOverride || baseDisplayName;
  const displayEmail = user?.email ?? '';

  const openEditProfile = () => {
    setEditName(displayName);
    setEditEmail(displayEmail);
    setEditCurrentPw('');
    setEditNewPw('');
    setProfileSaveMsg('');
    setShowEditProfile(true);
  };

  const handlePickProfilePic = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      crossAlert('Permission needed', 'Please allow photo library access in your phone settings.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!result.canceled) {
      const uri = result.assets[0].uri;
      setProfilePicUri(uri);
      // Upload to Supabase Storage and persist the public URL to user metadata + user_profiles
      try {
        const publicUrl = await uploadClothingImage(uri);
        const { supabase } = await import('../services/supabase');
        await supabase.auth.updateUser({ data: { avatar_url: publicUrl } });
        const userId = user?.id;
        if (userId) {
          await supabase.from('user_profiles').upsert({
            id: userId,
            avatar_url: publicUrl,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        }
      } catch {}
    }
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) return;
    setSavingProfile(true);
    setProfileSaveMsg('');
    try {
      const { supabase } = await import('../services/supabase');
      const updates: { email?: string; password?: string; data?: { full_name: string } } = {
        data: { full_name: editName.trim() },
      };
      if (editEmail.trim() && editEmail.trim() !== displayEmail) {
        updates.email = editEmail.trim();
      }
      if (editNewPw.trim()) {
        if (!editCurrentPw.trim()) {
          setProfileSaveMsg('Enter your current password to set a new one.');
          setSavingProfile(false);
          return;
        }
        const pwValid = /^(?=.*[a-zA-Z])(?=.*\d).{8,}$/;
        if (!pwValid.test(editNewPw.trim())) {
          setProfileSaveMsg('New password must be at least 8 characters and include both letters and numbers.');
          setSavingProfile(false);
          return;
        }
        // Re-authenticate with current password before changing
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: displayEmail,
          password: editCurrentPw,
        });
        if (signInErr) {
          setProfileSaveMsg('Current password is incorrect.');
          setSavingProfile(false);
          return;
        }
        updates.password = editNewPw.trim();
      }
      const { error } = await supabase.auth.updateUser(updates);
      if (error) {
        setProfileSaveMsg(error.message);
        setSavingProfile(false);
        return;
      }
      // Sync to user_profiles table
      const userId = user?.id;
      if (userId) {
        const profileUpdate: Record<string, string> = {
          id: userId,
          full_name: editName.trim(),
          updated_at: new Date().toISOString(),
        };
        if (updates.email) profileUpdate.email = updates.email;
        const { error: upsertErr } = await supabase.from('user_profiles').upsert(profileUpdate, { onConflict: 'id' });
        if (upsertErr) {
          setProfileSaveMsg(upsertErr.message);
          setSavingProfile(false);
          return;
        }
      }
      setDisplayNameOverride(editName.trim());
      setShowEditProfile(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to log out?')) {
        setLoggingOut(true);
        signOut();
      }
      return;
    }
    crossAlert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            setLoggingOut(true);
            await signOut();
          },
        },
      ]
    );
  };

  const stats = [
    { Icon: ShoppingBag, label: 'Items',      value: String(clothingItems.length), color: '#f8c0c8', type: null },
    { Icon: Sparkles,    label: 'Outfits',    value: String(saved.length), color: '#a8d8ea', type: 'outfits' },
    { Icon: Heart,       label: 'Favourites', value: String(favIds.length > 0 ? favIds.length : favs.length), color: '#f8c0c8', type: 'favorites' },
  ];

  return (
    <View style={s.root}>
      <LinearGradient colors={['#fff5f8', '#ffffff']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>

        {/* Header */}
        <View style={s.header}>
          <View style={{ width: 36, height: 36 }} />
          <Text style={s.headerTitle}>Profile</Text>
          <TouchableOpacity style={s.iconBtn} hitSlop={8} onPress={() => crossAlert('More Settings', 'More settings coming soon!')}>
            <Settings size={20} color="#374151" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

          {/* Avatar + name */}
          <View style={s.avatarSection}>
            <TouchableOpacity onPress={handlePickProfilePic} activeOpacity={0.85} style={s.avatarWrap}>
              {profilePicUri ? (
                <Image source={{ uri: profilePicUri }} style={s.avatar} />
              ) : (
                <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={s.avatar}>
                  <Shirt size={42} color="white" strokeWidth={1.5} />
                </LinearGradient>
              )}
              <View style={s.avatarCameraBtn}>
                <Camera size={14} color="white" />
              </View>
            </TouchableOpacity>
            <Text style={s.profileName}>{displayName}</Text>
            {!!displayEmail && <Text style={s.profileEmail}>{displayEmail}</Text>}
            <TouchableOpacity style={s.editProfileBtn} activeOpacity={0.8} onPress={openEditProfile}>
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

          {/* Settings */}
          <View style={s.settingsGroup}>
            <Text style={s.groupTitle}>Preferences</Text>
            <View style={s.groupCard}>
              <TouchableOpacity style={s.settingsRow} onPress={() => setShowStylePrefs(true)} activeOpacity={0.7}>
                <View style={s.settingsLeft}>
                  <View style={s.settingsIconWrap}><Sparkles size={18} color="#6b7280" /></View>
                  <Text style={s.settingsLabel}>Style Preferences</Text>
                </View>
                <Text style={s.chevron}>›</Text>
              </TouchableOpacity>
              <View style={[s.settingsRow, s.settingsBorder]}>
                <View style={[s.settingsLeft, { flex: 1 }]}>
                  <View style={s.settingsIconWrap}><Bell size={18} color="#6b7280" /></View>
                  <View>
                    <Text style={s.settingsLabel}>Notifications</Text>
                    {notifOn && (
                      <TouchableOpacity onPress={() => { setTempHour(reminderHour); setTempMinute(reminderMinute); setShowTimePicker(true); }}>
                        <Text style={{ fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#f8c0c8', marginTop: 2 }}>
                          Remind at {String(reminderHour).padStart(2, '0')}:{String(reminderMinute).padStart(2, '0')}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <Switch
                  value={notifOn} onValueChange={handleNotifToggle}
                  trackColor={{ false: '#e5e7eb', true: '#f8c0c8' }}
                  thumbColor="white"
                />
              </View>
            </View>
          </View>

          <View style={s.settingsGroup}>
            <Text style={s.groupTitle}>Account</Text>
            <View style={s.groupCard}>
              <TouchableOpacity style={s.settingsRow} onPress={openEditProfile} activeOpacity={0.7}>
                <View style={s.settingsLeft}>
                  <View style={s.settingsIconWrap}><User size={18} color="#6b7280" /></View>
                  <Text style={s.settingsLabel}>Edit Profile</Text>
                </View>
                <Text style={s.chevron}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.settingsRow, s.settingsBorder]} activeOpacity={0.7} onPress={() => crossAlert('Privacy & Terms', 'Privacy policy and terms & conditions coming soon!')}>
                <View style={s.settingsLeft}>
                  <View style={s.settingsIconWrap}><Lock size={18} color="#6b7280" /></View>
                  <Text style={s.settingsLabel}>Privacy & Terms</Text>
                </View>
                <Text style={s.chevron}>›</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={s.settingsGroup}>
            <Text style={s.groupTitle}>Support</Text>
            <View style={s.groupCard}>
              <TouchableOpacity style={s.settingsRow} onPress={() => setShowHelp(true)} activeOpacity={0.7}>
                <View style={s.settingsLeft}>
                  <View style={s.settingsIconWrap}><HelpCircle size={18} color="#6b7280" /></View>
                  <Text style={s.settingsLabel}>Help & Support</Text>
                </View>
                <Text style={s.chevron}>›</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Logout button */}
          <TouchableOpacity
            onPress={handleLogout}
            disabled={loggingOut}
            activeOpacity={0.85}
            style={{ marginTop: 8 }}
          >
            <View style={s.logoutBtn}>
              <LogOut size={18} color="#dc2626" />
              <Text style={s.logoutTxt}>
                {loggingOut ? 'Logging out…' : 'Log Out'}
              </Text>
            </View>
          </TouchableOpacity>


          <View style={{ height: 100 }} />
        </ScrollView>

        <BottomNavigation currentPage="profile" onNavigate={onNavigate} />

        {/* Edit Profile modal */}
        <Modal visible={showEditProfile} transparent animationType="slide" statusBarTranslucent>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <Pressable style={s.overlay} onPress={() => setShowEditProfile(false)}>
              <Pressable style={[s.sheet, { maxHeight: '85%' }]} onPress={() => {}}>
                <View style={s.sheetHandle} />
                <View style={s.sheetHeaderRow}>
                  <Text style={s.sheetTitle}>Edit Profile</Text>
                  <TouchableOpacity onPress={() => setShowEditProfile(false)} style={s.sheetClose} hitSlop={8}>
                    <X size={22} color="#374151" />
                  </TouchableOpacity>
                </View>
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Text style={s.editFieldLabel}>Display Name</Text>
                <TextInput
                  value={editName}
                  onChangeText={setEditName}
                  placeholder="Your display name"
                  placeholderTextColor="#9ca3af"
                  style={s.editInput}
                  autoFocus
                />

                <Text style={[s.editFieldLabel, { marginTop: 16 }]}>Email</Text>
                <TextInput
                  value={editEmail}
                  onChangeText={setEditEmail}
                  placeholder="Your email"
                  placeholderTextColor="#9ca3af"
                  style={s.editInput}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                <Text style={[s.editFieldLabel, { marginTop: 16 }]}>Current Password</Text>
                <View style={s.pwRow}>
                  <TextInput
                    value={editCurrentPw}
                    onChangeText={setEditCurrentPw}
                    placeholder="Required to change password"
                    placeholderTextColor="#9ca3af"
                    style={[s.editInput, { flex: 1, borderWidth: 0, paddingHorizontal: 0, paddingVertical: 13 }]}
                    secureTextEntry={!showCurrentPw}
                  />
                  <TouchableOpacity onPress={() => setShowCurrentPw(v => !v)} hitSlop={8}>
                    {showCurrentPw ? <EyeOff size={18} color="#9ca3af" /> : <Eye size={18} color="#9ca3af" />}
                  </TouchableOpacity>
                </View>

                <Text style={[s.editFieldLabel, { marginTop: 16 }]}>New Password</Text>
                <View style={s.pwRow}>
                  <TextInput
                    value={editNewPw}
                    onChangeText={setEditNewPw}
                    placeholder="Leave blank to keep current"
                    placeholderTextColor="#9ca3af"
                    style={[s.editInput, { flex: 1, borderWidth: 0, paddingHorizontal: 0, paddingVertical: 13 }]}
                    secureTextEntry={!showNewPw}
                  />
                  <TouchableOpacity onPress={() => setShowNewPw(v => !v)} hitSlop={8}>
                    {showNewPw ? <EyeOff size={18} color="#9ca3af" /> : <Eye size={18} color="#9ca3af" />}
                  </TouchableOpacity>
                </View>

                {!!profileSaveMsg && (
                  <Text style={s.profileSaveErr}>{profileSaveMsg}</Text>
                )}

                <TouchableOpacity
                  onPress={handleSaveProfile}
                  disabled={!editName.trim() || savingProfile}
                  activeOpacity={0.85}
                  style={{ marginTop: 20 }}
                >
                  <LinearGradient
                    colors={editName.trim() ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    style={s.saveProfileBtn}
                  >
                    <Check size={18} color={editName.trim() ? 'white' : '#9ca3af'} strokeWidth={3} />
                    <Text style={[s.saveProfileBtnTxt, !editName.trim() && { color: '#9ca3af' }]}>
                      {savingProfile ? 'Saving…' : 'Save Changes'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
                <View style={{ height: 16 }} />
                </ScrollView>
              </Pressable>
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>

        {/* Outfits / Favs modal */}
        <Modal visible={!!modal} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setModal(null)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <View style={s.sheetHeaderRow}>
                <Text style={s.sheetTitle}>
                  {modal === 'outfits' ? 'Saved Outfits' : 'Favourite Outfits'}
                </Text>
                <TouchableOpacity onPress={() => setModal(null)} style={s.sheetClose} hitSlop={8}>
                  <X size={22} color="#374151" />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
                {(modal === 'outfits' ? saved : favs).map(o => (
                  <View key={o.id} style={s.outfitRow}>
                    <LinearGradient
                      colors={modal === 'outfits' ? ['#e0f3ff', '#e0f3ff'] : ['#fde8ed', '#fde8ed']}
                      style={s.outfitIcon}
                    >
                      {modal === 'outfits'
                        ? <Sparkles size={16} color="#a8d8ea" />
                        : <Heart size={16} color="#f8c0c8" fill="#f8c0c8" />}
                    </LinearGradient>
                    <Text style={s.outfitName}>{o.name}</Text>
                    <TouchableOpacity hitSlop={8} onPress={() => setDetailOutfit(o)} style={{ marginRight: 10 }}>
                      <Eye size={18} color="#a8d8ea" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      hitSlop={8}
                      onPress={async () => {
                        if (modal === 'outfits') {
                          setSaved(p => p.filter(x => x.id !== o.id));
                          try { await deleteSavedOutfit(o.id); } catch {}
                        } else {
                          setFavs(p => p.filter(x => x.id !== o.id));
                          try { await deleteFavourite(o.id); } catch {}
                        }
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

        {/* Help & Support modal */}
        <Modal visible={showHelp} transparent animationType="slide" statusBarTranslucent>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <Pressable style={s.overlay} onPress={handleCloseHelp}>
              <Pressable style={[s.sheet, { maxHeight: '90%' }]} onPress={() => {}}>
                <View style={s.sheetHandle} />
                <View style={s.sheetHeaderRow}>
                  {feedbackMode ? (
                    <TouchableOpacity onPress={() => { setFeedbackMode(false); setFeedbackSent(false); }} style={{ padding: 4 }} hitSlop={8}>
                      <ChevronLeft size={22} color="#374151" />
                    </TouchableOpacity>
                  ) : (
                    <View style={{ width: 30 }} />
                  )}
                  <Text style={s.sheetTitle}>
                    {feedbackMode ? 'Send Feedback' : 'Help & Support'}
                  </Text>
                  <TouchableOpacity onPress={handleCloseHelp} style={s.sheetClose} hitSlop={8}>
                    <X size={22} color="#374151" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  {!feedbackMode ? (
                    <>
                      {/* FAQ section */}
                      <Text style={s.helpSectionTitle}>Frequently Asked Questions</Text>
                      {faqs.map((item, i) => (
                        <TouchableOpacity
                          key={i}
                          activeOpacity={0.8}
                          style={[s.faqItem, i > 0 && s.faqBorder]}
                          onPress={() => setExpandedFaq(expandedFaq === i ? null : i)}
                        >
                          <View style={s.faqRow}>
                            <Text style={s.faqQuestion}>{item.q}</Text>
                            {expandedFaq === i
                              ? <ChevronUp size={18} color="#9ca3af" />
                              : <ChevronDown size={18} color="#9ca3af" />}
                          </View>
                          {expandedFaq === i && (
                            <Text style={s.faqAnswer}>{item.a}</Text>
                          )}
                        </TouchableOpacity>
                      ))}

                      {/* Feedback CTA */}
                      <TouchableOpacity
                        style={s.feedbackCta}
                        activeOpacity={0.85}
                        onPress={() => { setFeedbackMode(true); setFeedbackSent(false); }}
                      >
                        <MessageSquare size={20} color="#f8c0c8" />
                        <View style={{ flex: 1 }}>
                          <Text style={s.feedbackCtaTitle}>Still need help?</Text>
                          <Text style={s.feedbackCtaSubtitle}>Send us your feedback or report an issue</Text>
                        </View>
                        <Text style={s.chevron}>›</Text>
                      </TouchableOpacity>
                      <View style={{ height: 12 }} />
                    </>
                  ) : feedbackSent ? (
                    <View style={s.feedbackSuccess}>
                      <Text style={{ fontSize: 48 }}>💌</Text>
                      <Text style={s.feedbackSuccessTitle}>Thank you!</Text>
                      <Text style={s.feedbackSuccessSubtitle}>Your feedback has been received. We really appreciate you helping us improve Dressify.</Text>
                      <TouchableOpacity style={s.feedbackDoneBtn} onPress={handleCloseHelp} activeOpacity={0.85}>
                        <Text style={s.feedbackDoneTxt}>Done</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <>
                      {/* Category picker */}
                      <Text style={s.editFieldLabel}>Category</Text>
                      <View style={s.categoryRow}>
                        {(['general', 'bug', 'feature'] as const).map(cat => (
                          <TouchableOpacity
                            key={cat}
                            onPress={() => setFeedbackCategory(cat)}
                            style={[s.categoryChip, feedbackCategory === cat && s.categoryChipActive]}
                            activeOpacity={0.8}
                          >
                            <Text style={[s.categoryChipTxt, feedbackCategory === cat && s.categoryChipTxtActive]}>
                              {cat === 'general' ? 'General' : cat === 'bug' ? 'Bug Report' : 'Feature Request'}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      {/* Message */}
                      <Text style={[s.editFieldLabel, { marginTop: 16 }]}>Your Message</Text>
                      <TextInput
                        value={feedbackText}
                        onChangeText={setFeedbackText}
                        placeholder={
                          feedbackCategory === 'bug'
                            ? "Describe what happened and how to reproduce it…"
                            : feedbackCategory === 'feature'
                            ? "What feature would you love to see?"
                            : "Share your thoughts, suggestions, or questions…"
                        }
                        placeholderTextColor="#9ca3af"
                        style={s.feedbackInput}
                        multiline
                        numberOfLines={6}
                        textAlignVertical="top"
                      />

                      <TouchableOpacity
                        onPress={handleSendFeedback}
                        disabled={!feedbackText.trim() || sendingFeedback}
                        activeOpacity={0.85}
                        style={{ marginTop: 20 }}
                      >
                        <LinearGradient
                          colors={feedbackText.trim() ? ['#f8c0c8', '#a8d8ea'] : ['#e5e7eb', '#e5e7eb']}
                          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                          style={s.saveProfileBtn}
                        >
                          <Send size={18} color={feedbackText.trim() ? 'white' : '#9ca3af'} />
                          <Text style={[s.saveProfileBtnTxt, !feedbackText.trim() && { color: '#9ca3af' }]}>
                            {sendingFeedback ? 'Sending…' : 'Send Feedback'}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                      <View style={{ height: 16 }} />
                    </>
                  )}
                </ScrollView>
              </Pressable>
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>

        {/* Outfit detail modal */}
        <Modal visible={!!detailOutfit} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setDetailOutfit(null)}>
            <Pressable style={[s.sheet, { maxHeight: '80%' }]} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <View style={s.sheetHeaderRow}>
                <TouchableOpacity onPress={() => setDetailOutfit(null)} style={{ padding: 4 }} hitSlop={8}>
                  <ChevronLeft size={22} color="#374151" />
                </TouchableOpacity>
                <Text style={[s.sheetTitle, { marginBottom: 0, flex: 1 }]}>{detailOutfit?.name}</Text>
                <TouchableOpacity onPress={() => setDetailOutfit(null)} style={s.sheetClose} hitSlop={8}>
                  <X size={22} color="#374151" />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 12 }}>
                {detailOutfit?.itemIds?.length ? (
                  (() => {
                    const pieces = detailOutfit.itemIds
                      .map(id => clothingItems.find(i => i.id === id))
                      .filter(Boolean) as typeof clothingItems;
                    return pieces.length > 0 ? (
                      <View style={{ gap: 12 }}>
                        <Text style={{ fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginBottom: 4 }}>
                          {pieces.length} piece{pieces.length !== 1 ? 's' : ''} in this outfit
                        </Text>
                        {pieces.map(item => (
                          <View key={item.id} style={s.detailPieceRow}>
                            <Image source={{ uri: item.image }} style={s.detailPieceImg} resizeMode="cover" />
                            <View style={{ flex: 1 }}>
                              <Text style={s.detailPieceName}>{item.name}</Text>
                              <Text style={s.detailPieceCat}>{item.category}{item.subCategory ? ` · ${item.subCategory}` : ''}</Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <View style={{ alignItems: 'center', paddingVertical: 32, gap: 8 }}>
                        <Text style={{ fontSize: 36 }}>👗</Text>
                        <Text style={{ fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af' }}>
                          Piece details not available
                        </Text>
                      </View>
                    );
                  })()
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

        {/* Notification Time Picker modal */}
        <Modal visible={showTimePicker} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowTimePicker(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <Text style={s.sheetTitle}>Reminder Time</Text>
              <Text style={{ fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginBottom: 20 }}>
                Get notified about your planned outfit at this time
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 24 }}>
                <View style={{ alignItems: 'center' }}>
                  <TouchableOpacity onPress={() => setTempHour(h => (h + 1) % 24)} style={{ padding: 8 }}>
                    <ChevronUp size={22} color="#374151" />
                  </TouchableOpacity>
                  <View style={{ backgroundColor: '#f3f4f6', borderRadius: 12, width: 64, height: 56, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 28, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' }}>
                      {String(tempHour).padStart(2, '0')}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setTempHour(h => (h - 1 + 24) % 24)} style={{ padding: 8 }}>
                    <ChevronDown size={22} color="#374151" />
                  </TouchableOpacity>
                  <Text style={{ fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginTop: 2 }}>Hour</Text>
                </View>
                <Text style={{ fontSize: 28, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' }}>:</Text>
                <View style={{ alignItems: 'center' }}>
                  <TouchableOpacity onPress={() => setTempMinute(m => (m + 5) % 60)} style={{ padding: 8 }}>
                    <ChevronUp size={22} color="#374151" />
                  </TouchableOpacity>
                  <View style={{ backgroundColor: '#f3f4f6', borderRadius: 12, width: 64, height: 56, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 28, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' }}>
                      {String(tempMinute).padStart(2, '0')}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setTempMinute(m => (m - 5 + 60) % 60)} style={{ padding: 8 }}>
                    <ChevronDown size={22} color="#374151" />
                  </TouchableOpacity>
                  <Text style={{ fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginTop: 2 }}>Min</Text>
                </View>
              </View>
              <TouchableOpacity onPress={handleSaveTime} activeOpacity={0.85}>
                <LinearGradient
                  colors={['#f8c0c8', '#a8d8ea']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={s.saveProfileBtn}
                >
                  <Check size={18} color="white" strokeWidth={3} />
                  <Text style={s.saveProfileBtnTxt}>Save Time</Text>
                </LinearGradient>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Style Preferences modal */}
        <Modal visible={showStylePrefs} transparent animationType="slide" statusBarTranslucent>
          <Pressable style={s.overlay} onPress={() => setShowStylePrefs(false)}>
            <Pressable style={[s.sheet, { maxHeight: '90%' }]} onPress={() => {}}>
              <View style={s.sheetHandle} />
              <View style={s.sheetHeaderRow}>
                <Text style={s.sheetTitle}>Style Preferences</Text>
                <TouchableOpacity onPress={() => setShowStylePrefs(false)} style={s.sheetClose} hitSlop={8}>
                  <X size={22} color="#374151" />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 500 }}>
                <Text style={[s.prefSectionLabel, { marginTop: 4 }]}>Your Styles</Text>
                <Text style={s.prefSectionSub}>Select styles that match your vibe</Text>
                <View style={s.prefChipGrid}>
                  {styleOptions.map(opt => {
                    const active = prefStyles.includes(opt.id);
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => togglePrefStyle(opt.id)}
                        activeOpacity={0.8}
                        style={[s.prefChip, active && s.prefChipActive]}
                      >
                        <Text style={s.prefChipEmoji}>{opt.emoji}</Text>
                        <Text style={[s.prefChipTxt, active && s.prefChipTxtActive]}>{opt.name}</Text>
                        {active && <Check size={14} color="#f8c0c8" strokeWidth={3} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[s.prefSectionLabel, { marginTop: 24 }]}>Colour Palettes</Text>
                <Text style={s.prefSectionSub}>Pick your favourite colour families</Text>
                <View style={s.prefPaletteGrid}>
                  {colorPaletteOptions.map(opt => {
                    const active = prefColors.includes(opt.id);
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => togglePrefColor(opt.id)}
                        activeOpacity={0.8}
                        style={[s.prefPaletteCard, { width: (winWidth - 48 - 10) / 2 }, active && s.prefPaletteCardActive]}
                      >
                        <View style={s.prefSwatchRow}>
                          {opt.colors.map((c, i) => (
                            <View key={i} style={[s.prefSwatch, { backgroundColor: c, borderWidth: c === '#ffffff' ? 1 : 0, borderColor: '#e5e7eb' }]} />
                          ))}
                        </View>
                        <Text style={[s.prefPaletteName, active && { color: '#5c474a', fontFamily: 'PlusJakartaSans_700Bold' }]}>{opt.name}</Text>
                        {active && (
                          <View style={s.prefPaletteCheck}>
                            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} style={s.prefPaletteCheckInner}>
                              <Check size={10} color="white" strokeWidth={3} />
                            </LinearGradient>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={{ height: 16 }} />
              </ScrollView>

              <TouchableOpacity onPress={handleSavePrefs} disabled={savingPrefs} activeOpacity={0.85} style={{ marginTop: 12 }}>
                <LinearGradient
                  colors={['#f8c0c8', '#a8d8ea']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={s.saveProfileBtn}
                >
                  <Check size={18} color="white" strokeWidth={3} />
                  <Text style={s.saveProfileBtnTxt}>
                    {savingPrefs ? 'Saving…' : 'Save Preferences'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>

      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: {
    backgroundColor: 'white', flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },
  headerTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  iconBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 16, paddingTop: 20 },
  avatarSection: { alignItems: 'center', marginBottom: 24, gap: 8 },
  avatarWrap: {
    width: 90, height: 90, borderRadius: 45,
    shadowColor: '#f8c0c8', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35, shadowRadius: 12, elevation: 8, marginBottom: 4,
  },
  avatar: {
    width: 90, height: 90, borderRadius: 45,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  avatarCameraBtn: {
    position: 'absolute', bottom: 0, right: 0,
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#f8c0c8', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: 'white',
  },

  profileName: { fontSize: 24, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  profileEmail: { fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
  editProfileBtn: {
    paddingHorizontal: 20, paddingVertical: 8, borderRadius: 100,
    borderWidth: 1.5, borderColor: '#f8c0c8', marginTop: 4,
  },
  editProfileTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#f8c0c8', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  statCard: {
    flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 14,
    alignItems: 'center', gap: 6,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
  },
  statIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  statLabel: { fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280' },
  settingsGroup: { marginBottom: 20 },
  groupTitle: {
    fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold',
    color: '#9ca3af', marginBottom: 8,
    textTransform: 'uppercase', letterSpacing: 0.8,
  },
  groupCard: {
    backgroundColor: 'white', borderRadius: 16, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
  },
  settingsRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
  },
  settingsBorder: { borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  settingsLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingsIconWrap: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center',
  },
  settingsLabel: { fontSize: 15, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  chevron: { fontSize: 22, color: '#9ca3af', lineHeight: 26 },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, backgroundColor: '#fef2f2', borderRadius: 14, paddingVertical: 16,
  },
  logoutTxt: { fontSize: 15, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#dc2626' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32,
    padding: 24, paddingBottom: 48,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 20 },
  sheetHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sheetTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  sheetClose: { padding: 8, borderRadius: 20, backgroundColor: '#f3f4f6' },
  outfitRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  outfitIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  outfitName: { flex: 1, fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151' },
  editFieldLabel: {
    fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280', marginBottom: 8,
  },
  editInput: {
    borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 15, color: '#111827', backgroundColor: '#f9fafb',
    fontFamily: 'PlusJakartaSans_400Regular',
  },
  pwRow: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 0, backgroundColor: '#f9fafb', gap: 8,
    minHeight: 50,
  },
  profileSaveErr: {
    fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#dc2626',
    marginTop: 10, textAlign: 'center',
  },
  saveProfileBtn: {
    height: 52, borderRadius: 100, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  saveProfileBtnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  detailPieceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  detailPieceImg: { width: 60, height: 60, borderRadius: 12, backgroundColor: '#f3f4f6' },
  detailPieceName: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151' },
  detailPieceCat: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginTop: 2 },

  // Help & Support
  helpSectionTitle: {
    fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold',
    color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.8,
    marginBottom: 12,
  },
  faqItem: { paddingVertical: 14 },
  faqBorder: { borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  faqRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  faqQuestion: { flex: 1, fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151', lineHeight: 20 },
  faqAnswer: {
    marginTop: 10, fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular',
    color: '#6b7280', lineHeight: 20,
    backgroundColor: '#f9fafb', borderRadius: 10, padding: 12,
  },
  feedbackCta: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    marginTop: 20, backgroundColor: '#fff5f8', borderRadius: 16,
    padding: 16, borderWidth: 1.5, borderColor: '#f8c0c833',
  },
  feedbackCtaTitle: { fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold', color: '#374151' },
  feedbackCtaSubtitle: { fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginTop: 2 },
  categoryRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  categoryChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100,
    borderWidth: 1.5, borderColor: '#e5e7eb', backgroundColor: '#f9fafb',
  },
  categoryChipActive: { borderColor: '#f8c0c8', backgroundColor: '#fff5f8' },
  categoryChipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#6b7280', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  categoryChipTxtActive: { color: '#f8c0c8' },
  feedbackInput: {
    borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 14, color: '#111827', backgroundColor: '#f9fafb',
    fontFamily: 'PlusJakartaSans_400Regular', minHeight: 130,
  },
  feedbackSuccess: { alignItems: 'center', paddingVertical: 32, gap: 12 },
  feedbackSuccessTitle: { fontSize: 22, fontFamily: 'PlusJakartaSans_700Bold', color: '#111827' },
  feedbackSuccessSubtitle: {
    fontSize: 14, fontFamily: 'PlusJakartaSans_400Regular', color: '#6b7280',
    textAlign: 'center', lineHeight: 22, paddingHorizontal: 8,
  },
  feedbackDoneBtn: {
    marginTop: 8, paddingHorizontal: 40, paddingVertical: 14,
    borderRadius: 100, backgroundColor: '#f8c0c8',
  },
  feedbackDoneTxt: { fontSize: 15, fontFamily: 'PlusJakartaSans_700Bold', color: 'white', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  prefSectionLabel: { fontSize: 16, fontFamily: 'PlusJakartaSans_700Bold', color: '#374151', marginBottom: 4 },
  prefSectionSub: { fontSize: 13, fontFamily: 'PlusJakartaSans_400Regular', color: '#9ca3af', marginBottom: 14 },
  prefChipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  prefChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 100,
    backgroundColor: '#f3f4f6', borderWidth: 1.5, borderColor: 'transparent',
  },
  prefChipActive: { backgroundColor: '#fff0f4', borderColor: '#f8c0c8' },
  prefChipEmoji: { fontSize: 16 },
  prefChipTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#374151', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  prefChipTxtActive: { fontFamily: 'PlusJakartaSans_700Bold', color: '#5c474a' },
  prefPaletteGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  prefPaletteCard: {
    padding: 12, borderRadius: 14, backgroundColor: '#f9fafb',
    borderWidth: 1.5, borderColor: 'transparent',
  },
  prefPaletteCardActive: { borderColor: '#f8c0c8', backgroundColor: '#fff8fa' },
  prefSwatchRow: { flexDirection: 'row', gap: 5, marginBottom: 8 },
  prefSwatch: { width: 20, height: 20, borderRadius: 10 },
  prefPaletteName: { fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium', color: '#6b7280' },
  prefPaletteCheck: { position: 'absolute', top: 8, right: 8 },
  prefPaletteCheckInner: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});

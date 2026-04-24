import { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Modal,
  TextInput, ScrollView, ImageBackground, Dimensions,
  KeyboardAvoidingView, Platform, Pressable,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Shirt, X, Mail, Lock } from 'lucide-react-native';

const { height } = Dimensions.get('window');

interface WelcomeScreenProps {
  onGetStarted: () => void;
}

const GIcon = () => (
  <View style={s.gIconWrap}>
    <Text style={s.gIconText}>G</Text>
  </View>
);

function AuthModal({
  visible, onClose, title, headerColors, isSignup, onSubmit,
  onSwitchModal, onGooglePress,
}: {
  visible: boolean; onClose: () => void; title: string;
  headerColors: readonly [string, string]; isSignup: boolean;
  onSubmit: () => void; onSwitchModal: () => void; onGooglePress: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={s.modalOverlay}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.kavWrap}>
          <View style={s.modalCard}>
            <LinearGradient colors={headerColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.modalHeader}>
              <Text style={s.modalTitle}>{title}</Text>
              <Pressable onPress={onClose} style={s.modalClose} hitSlop={8}>
                <X size={24} color="white" />
              </Pressable>
            </LinearGradient>

            <ScrollView style={s.modalScroll} contentContainerStyle={s.modalScrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Google btn */}
              <TouchableOpacity onPress={onGooglePress} style={s.googleRowBtn} activeOpacity={0.75}>
                <GIcon />
                <Text style={s.googleRowBtnText}>Continue with Google</Text>
              </TouchableOpacity>

              {/* Divider */}
              <View style={s.divRow}>
                <View style={s.divLine} />
                <Text style={s.divText}>or with email</Text>
                <View style={s.divLine} />
              </View>

              {isSignup && (
                <View style={s.fieldWrap}>
                  <Text style={s.fieldLabel}>Name</Text>
                  <TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor="#9ca3af" style={s.input} />
                </View>
              )}

              <View style={s.fieldWrap}>
                <Text style={s.fieldLabel}>Email</Text>
                <View style={s.inputIconWrap}>
                  <Mail size={18} color="#9ca3af" style={s.inputIconPos} />
                  <TextInput value={email} onChangeText={setEmail} placeholder="your@email.com" keyboardType="email-address" autoCapitalize="none" placeholderTextColor="#9ca3af" style={[s.input, s.inputWithIcon]} />
                </View>
              </View>

              <View style={s.fieldWrap}>
                <Text style={s.fieldLabel}>Password</Text>
                <View style={s.inputIconWrap}>
                  <Lock size={18} color="#9ca3af" style={s.inputIconPos} />
                  <TextInput value={password} onChangeText={setPassword} placeholder={isSignup ? '••••••••' : 'Enter your password'} secureTextEntry placeholderTextColor="#9ca3af" style={[s.input, s.inputWithIcon]} />
                </View>
              </View>

              <TouchableOpacity onPress={onSubmit} activeOpacity={0.85} style={{ marginTop: 8 }}>
                <LinearGradient
                  colors={headerColors}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={s.submitBtn}
                >
                  <Text style={s.submitBtnText}>{isSignup ? 'Sign Up' : 'Log In'}</Text>
                </LinearGradient>
              </TouchableOpacity>

              <View style={s.switchRow}>
                <Text style={s.switchText}>{isSignup ? 'Already have an account? ' : "Don't have an account? "}</Text>
                <TouchableOpacity onPress={() => { onClose(); onSwitchModal(); }}>
                  <Text style={[s.switchLink, { color: headerColors[0] }]}>{isSignup ? 'Log In' : 'Sign Up'}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export function WelcomeScreen({ onGetStarted }: WelcomeScreenProps) {
  const [showLogin, setShowLogin] = useState(false);
  const [showSignup, setShowSignup] = useState(false);
  const [showGoogle, setShowGoogle] = useState(false);

  const googleAccounts = [
    { name: 'Sy', email: 'sy@email.com' },
    { name: 'Personal Account', email: 'personal@gmail.com' },
    { name: 'Work Account', email: 'work@company.com' },
  ];

  return (
    <View style={s.root}>
      {/* Background image with blur overlay */}
      <ImageBackground
        source={{ uri: 'https://images.unsplash.com/photo-1509319117193-57bab727e09d?w=800' }}
        style={StyleSheet.absoluteFill}
        imageStyle={{ opacity: 0.2 }}
        blurRadius={Platform.OS === 'ios' ? 10 : 4}
      />

      {/* Pink-to-white gradient overlay */}
      <LinearGradient
        colors={['rgba(255,245,248,0.7)', 'rgba(255,255,255,0.9)']}
        style={StyleSheet.absoluteFill}
      />

      <View style={s.content}>
        {/* Logo box */}
        <LinearGradient
          colors={['#f8c0c8', '#a8d8ea']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={s.logoBox}
        >
          <Shirt size={72} color="white" strokeWidth={1.5} />
        </LinearGradient>

        {/* Title */}
        <View style={s.titleWrap}>
          <Text style={s.appName}>Dressify</Text>
          <Text style={s.tagline}>Your magical closet awaits! ✨</Text>
        </View>

        {/* Buttons */}
        <View style={s.btnGroup}>
          <TouchableOpacity onPress={() => setShowLogin(true)} activeOpacity={0.85} style={s.loginBtnWrap}>
            <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.primaryBtn}>
              <Text style={s.primaryBtnText}>Log In</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setShowSignup(true)} activeOpacity={0.85}>
            <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.primaryBtn}>
              <Text style={s.primaryBtnText}>Sign Up</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Divider */}
        <View style={s.divRow}>
          <View style={s.divLine} />
          <Text style={s.divText}>Or join with</Text>
          <View style={s.divLine} />
        </View>

        {/* Google icon button */}
        <TouchableOpacity onPress={() => setShowGoogle(true)} style={s.socialBtn} activeOpacity={0.8}>
          <GIcon />
        </TouchableOpacity>
      </View>

      {/* Login modal */}
      <AuthModal
        visible={showLogin}
        onClose={() => setShowLogin(false)}
        title="Welcome Back!"
        headerColors={['#f8c0c8', '#a8d8ea']}
        isSignup={false}
        onSubmit={onGetStarted}
        onSwitchModal={() => setShowSignup(true)}
        onGooglePress={() => { setShowLogin(false); setShowGoogle(true); }}
      />

      {/* Signup modal */}
      <AuthModal
        visible={showSignup}
        onClose={() => setShowSignup(false)}
        title="Join Dressify!"
        headerColors={['#a8d8ea', '#f8c0c8']}
        isSignup={true}
        onSubmit={onGetStarted}
        onSwitchModal={() => setShowLogin(true)}
        onGooglePress={() => { setShowSignup(false); setShowGoogle(true); }}
      />

      {/* Google accounts modal */}
      <Modal visible={showGoogle} transparent animationType="fade" statusBarTranslucent>
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <LinearGradient colors={['#f8c0c8', '#a8d8ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.modalHeader}>
              <Text style={s.modalTitle}>Choose Google Account</Text>
              <Pressable onPress={() => setShowGoogle(false)} style={s.modalClose} hitSlop={8}>
                <X size={24} color="white" />
              </Pressable>
            </LinearGradient>
            <View style={{ padding: 24 }}>
              {googleAccounts.map((acc, i) => (
                <TouchableOpacity key={i} onPress={onGetStarted} style={s.googleAccountRow} activeOpacity={0.75}>
                  <GIcon />
                  <View>
                    <Text style={s.accName}>{acc.name}</Text>
                    <Text style={s.accEmail}>{acc.email}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const PINK = '#f8c0c8';
const BLUE = '#a8d8ea';
const DARK = '#5c474a';

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff5f8' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 28 },
  logoBox: {
    width: 150, height: 180, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: PINK, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 20, elevation: 10,
  },
  titleWrap: { alignItems: 'center', gap: 8 },
  appName: { fontSize: 52, color: DARK, fontFamily: 'PlusJakartaSans_700Bold', letterSpacing: -1 },
  tagline: { fontSize: 18, color: DARK, fontFamily: 'PlusJakartaSans_500Medium' },
  btnGroup: { width: '100%', gap: 12 },
  loginBtnWrap: {},
  primaryBtn: {
    height: 56, borderRadius: 100, alignItems: 'center', justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,
  },
  primaryBtnText: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, letterSpacing: 0.5 },
  divRow: { flexDirection: 'row', alignItems: 'center', width: '100%', gap: 12 },
  divLine: { flex: 1, height: 1, backgroundColor: 'rgba(92,71,74,0.18)' },
  divText: { fontSize: 14, color: DARK, fontFamily: 'PlusJakartaSans_500Medium' },
  socialBtn: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: 'white', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 5,
  },
  gIconWrap: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#f1f3f4', alignItems: 'center', justifyContent: 'center' },
  gIconText: { color: '#4285F4', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  kavWrap: { width: '100%', alignItems: 'center' },
  modalCard: { backgroundColor: 'white', borderRadius: 28, width: '100%', maxWidth: 420, overflow: 'hidden', maxHeight: height * 0.88 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 20 },
  modalTitle: { fontSize: 22, color: 'white', fontFamily: 'PlusJakartaSans_700Bold' },
  modalClose: { padding: 6, borderRadius: 20 },
  modalScroll: {},
  modalScrollContent: { padding: 24, gap: 16 },
  googleRowBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
    borderWidth: 2, borderColor: '#e5e7eb', borderRadius: 12, padding: 14,
  },
  googleRowBtnText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 15 },
  fieldWrap: { gap: 8 },
  fieldLabel: { fontSize: 13, color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold' },
  inputIconWrap: {},
  inputIconPos: { position: 'absolute', left: 13, top: 14, zIndex: 1 },
  input: {
    borderWidth: 2, borderColor: '#e5e7eb', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 15, color: '#111827', backgroundColor: '#f9fafb',
    fontFamily: 'PlusJakartaSans_400Regular',
  },
  inputWithIcon: { paddingLeft: 42 },
  submitBtn: { height: 56, borderRadius: 100, alignItems: 'center', justifyContent: 'center', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6 },
  submitBtnText: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, letterSpacing: 0.5 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', paddingBottom: 4 },
  switchText: { fontSize: 14, color: '#6b7280', fontFamily: 'PlusJakartaSans_400Regular' },
  switchLink: { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold' },
  googleAccountRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    borderWidth: 2, borderColor: '#e5e7eb', borderRadius: 12, padding: 14, marginBottom: 10,
  },
  accName: { fontFamily: 'PlusJakartaSans_600SemiBold', color: '#111827', fontSize: 14 },
  accEmail: { fontSize: 12, color: '#6b7280', fontFamily: 'PlusJakartaSans_400Regular', marginTop: 2 },
});

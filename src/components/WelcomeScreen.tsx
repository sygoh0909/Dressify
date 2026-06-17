// src/components/WelcomeScreen.tsx
import { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Modal,
  TextInput, ScrollView, Dimensions,
  KeyboardAvoidingView, Platform, Pressable,
  ActivityIndicator,
} from 'react-native';
import { crossAlert } from '../services/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { X, Mail, Lock, User, Eye, EyeOff } from 'lucide-react-native';
import Svg, { Path, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import { useAuth } from '../context/AuthContext';

const { height } = Dimensions.get('window');

interface Props { onGetStarted: () => void; }

// ── App icon (shirt + AI sparkles) ───────────────────────────
function AppIcon({ size = 96 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <SvgGradient id="shirtFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="white" stopOpacity="1" />
          <Stop offset="1" stopColor="white" stopOpacity="0.85" />
        </SvgGradient>
      </Defs>
      {/* T-shirt with smooth thick sleeves */}
      <Path
        d="M 36 16 C 34 17, 28 20, 24 24 C 20 28, 14 32, 12 34 C 11 35, 12 37, 14 37 L 22 37 C 24 37, 26 36, 27 34 L 28 32 L 28 82 C 28 84, 30 86, 32 86 L 68 86 C 70 86, 72 84, 72 82 L 72 32 L 73 34 C 74 36, 76 37, 78 37 L 86 37 C 88 37, 89 35, 88 34 C 86 32, 80 28, 76 24 C 72 20, 66 17, 64 16 C 62 23, 56 27, 50 27 C 44 27, 38 23, 36 16 Z"
        fill="url(#shirtFill)"
      />
      {/* Neckline */}
      <Path
        d="M 36 16 C 38 23, 44 27, 50 27 C 56 27, 62 23, 64 16"
        fill="none"
        stroke="white"
        strokeWidth="1.5"
        strokeOpacity="0.4"
        strokeLinecap="round"
      />
      {/* AI sparkle — large */}
      <Path
        d="M 85 10 L 87 15.5 L 92.5 17.5 L 87 19.5 L 85 25 L 83 19.5 L 77.5 17.5 L 83 15.5 Z"
        fill="white"
        fillOpacity="0.9"
      />
      {/* AI sparkle — medium */}
      <Path
        d="M 91 30 L 92 32.5 L 94.5 33.5 L 92 34.5 L 91 37 L 90 34.5 L 87.5 33.5 L 90 32.5 Z"
        fill="white"
        fillOpacity="0.7"
      />
      {/* AI sparkle — tiny */}
      <Path
        d="M 78 6 L 78.8 8 L 81 8.8 L 78.8 9.6 L 78 11.5 L 77.2 9.6 L 75 8.8 L 77.2 8 Z"
        fill="white"
        fillOpacity="0.6"
      />
    </Svg>
  );
}

// ── Small helpers ─────────────────────────────────────────────
const GIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <Path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <Path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <Path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </Svg>
);

function PwInput({ value, onChange, placeholder }: {
  value: string; onChange: (v: string) => void; placeholder: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <View>
      <Lock size={18} color="#9ca3af" style={s.iconL} />
      <TextInput
        value={value} onChangeText={onChange}
        placeholder={placeholder} placeholderTextColor="#9ca3af"
        secureTextEntry={!show} style={[s.input, { paddingLeft: 44, paddingRight: 44 }]}
      />
      <TouchableOpacity onPress={() => setShow(v => !v)} style={s.iconR} hitSlop={10}>
        {show
          ? <EyeOff size={18} color="#9ca3af" />
          : <Eye size={18} color="#9ca3af" />}
      </TouchableOpacity>
    </View>
  );
}

// ── Login Modal ───────────────────────────────────────────────
function LoginModal({ visible, onClose, onSuccess, onSwitchSignup, onGoogle }: {
  visible: boolean; onClose: () => void; onSuccess: () => void;
  onSwitchSignup: () => void; onGoogle: () => void;
}) {
  const { signIn, resetPassword } = useAuth();
  const [email, setEmail]       = useState('');
  const [pw, setPw]             = useState('');
  const [busy, setBusy]         = useState(false);
  const [err, setErr]           = useState('');
  const [resetSent, setResetSent] = useState(false);

  const submit = async () => {
    if (!email.trim() || !pw) { setErr('Please fill in all fields'); return; }
    setBusy(true); setErr('');
    const { error } = await signIn(email, pw);
    setBusy(false);
    if (error) { setErr(error); return; }
    onClose(); onSuccess();
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setErr('Enter your email address first, then tap Forgot Password');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setErr('Please enter a valid email address');
      return;
    }
    setBusy(true); setErr('');
    const { error } = await resetPassword(email);
    setBusy(false);
    if (error) { setErr(error); return; }
    setResetSent(true);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={s.overlay}
      >
        <View style={s.card}>
          <LinearGradient
            colors={['#f8c0c8', '#a8d8ea']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={s.cardHeader}
          >
            <Text style={s.cardTitle}>Welcome Back!</Text>
            <Pressable onPress={onClose} hitSlop={12} style={s.closeBtn}>
              <X size={22} color="white" />
            </Pressable>
          </LinearGradient>

          <ScrollView
            contentContainerStyle={s.cardBody}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Google */}
            <TouchableOpacity onPress={onGoogle} style={s.googleBtn} activeOpacity={0.75}>
              <GIcon />
              <Text style={s.googleTxt}>Continue with Google</Text>
            </TouchableOpacity>

            <View style={s.dividerRow}>
              <View style={s.dividerLine} />
              <Text style={s.dividerTxt}>or with email</Text>
              <View style={s.dividerLine} />
            </View>

            {resetSent && (
              <View style={s.successBox}>
                <Text style={s.successTxt}>Check your email for a password reset link.</Text>
              </View>
            )}

            {!!err && (
              <View style={s.errBox}>
                <Text style={s.errTxt}>{err}</Text>
              </View>
            )}

            <Text style={s.label}>Email</Text>
            <View>
              <Mail size={18} color="#9ca3af" style={s.iconL} />
              <TextInput
                value={email} onChangeText={setEmail}
                placeholder="your@email.com" keyboardType="email-address"
                autoCapitalize="none" placeholderTextColor="#9ca3af"
                style={[s.input, { paddingLeft: 44 }]}
              />
            </View>

            <Text style={[s.label, { marginTop: 14 }]}>Password</Text>
            <PwInput value={pw} onChange={setPw} placeholder="Enter your password" />

            <TouchableOpacity onPress={handleForgotPassword} style={{ alignSelf: 'flex-end', marginTop: 8 }}>
              <Text style={{ fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#f8c0c8' }}>
                Forgot Password?
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={submit} disabled={busy} activeOpacity={0.85} style={{ marginTop: 14 }}>
              <LinearGradient
                colors={['#f8c0c8', '#a8d8ea']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={s.submitBtn}
              >
                {busy
                  ? <ActivityIndicator color="white" />
                  : <Text style={s.submitTxt}>Log In</Text>}
              </LinearGradient>
            </TouchableOpacity>

            <View style={s.switchRow}>
              <Text style={s.switchTxt}>No account? </Text>
              <TouchableOpacity onPress={() => { onClose(); onSwitchSignup(); }}>
                <Text style={[s.switchLink, { color: '#a8d8ea' }]}>Sign Up</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Sign Up Modal ─────────────────────────────────────────────
function SignupModal({ visible, onClose, onSuccess, onSwitchLogin, onGoogle }: {
  visible: boolean; onClose: () => void; onSuccess: () => void;
  onSwitchLogin: () => void; onGoogle: () => void;
}) {
  const { signUp, signIn } = useAuth();
  const [name, setName]   = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw]       = useState('');
  const [pw2, setPw2]     = useState('');
  const [busy, setBusy]   = useState(false);
  const [err, setErr]     = useState('');

  const submit = async () => {
    if (!name.trim() || !email.trim() || !pw) { setErr('Please fill in all fields'); return; }
    const pwValid = /^(?=.*[a-zA-Z])(?=.*\d).{8,}$/;
    if (!pwValid.test(pw)) { setErr('Password must be at least 8 characters and include both letters and numbers'); return; }
    if (pw !== pw2) { setErr('Passwords do not match'); return; }
    setBusy(true); setErr('');
    const { error } = await signUp(email, pw, name);
    if (error === 'ALREADY_REGISTERED') {
      setBusy(false);
      setErr('This email is already registered. Please log in instead.');
      return;
    }
    if (error) { setBusy(false); setErr(error); return; }
    // Auto-login after successful registration
    const { error: loginErr } = await signIn(email, pw);
    setBusy(false);
    if (loginErr) {
      // If auto-login fails (e.g. email confirmation required), fall back
      crossAlert(
        'Check your email!',
        'We sent a confirmation link. Click it then come back and log in.',
        [{ text: 'OK', onPress: () => { onClose(); onSwitchLogin(); } }]
      );
      return;
    }
    onClose(); onSuccess();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={s.overlay}
      >
        <View style={s.card}>
          <LinearGradient
            colors={['#a8d8ea', '#f8c0c8']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={s.cardHeader}
          >
            <Text style={s.cardTitle}>Join Dressify!</Text>
            <Pressable onPress={onClose} hitSlop={12} style={s.closeBtn}>
              <X size={22} color="white" />
            </Pressable>
          </LinearGradient>

          <ScrollView
            contentContainerStyle={s.cardBody}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <TouchableOpacity onPress={onGoogle} style={s.googleBtn} activeOpacity={0.75}>
              <GIcon />
              <Text style={s.googleTxt}>Sign up with Google</Text>
            </TouchableOpacity>

            <View style={s.dividerRow}>
              <View style={s.dividerLine} />
              <Text style={s.dividerTxt}>or with email</Text>
              <View style={s.dividerLine} />
            </View>

            {!!err && (
              <View style={s.errBox}>
                <Text style={s.errTxt}>{err}</Text>
                {err.includes('already registered') && (
                  <TouchableOpacity onPress={() => { onClose(); onSwitchLogin(); }} style={{ marginTop: 8 }}>
                    <Text style={{ fontSize: 13, fontFamily: 'PlusJakartaSans_700Bold', color: '#f8c0c8' }}>
                      Go to Login →
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <Text style={s.label}>Name</Text>
            <View>
              <User size={18} color="#9ca3af" style={s.iconL} />
              <TextInput
                value={name} onChangeText={setName}
                placeholder="Your name" placeholderTextColor="#9ca3af"
                style={[s.input, { paddingLeft: 44 }]}
              />
            </View>

            <Text style={[s.label, { marginTop: 14 }]}>Email</Text>
            <View>
              <Mail size={18} color="#9ca3af" style={s.iconL} />
              <TextInput
                value={email} onChangeText={setEmail}
                placeholder="your@email.com" keyboardType="email-address"
                autoCapitalize="none" placeholderTextColor="#9ca3af"
                style={[s.input, { paddingLeft: 44 }]}
              />
            </View>

            <Text style={[s.label, { marginTop: 14 }]}>Password</Text>
            <PwInput value={pw} onChange={setPw} placeholder="At least 8 characters, letters & numbers" />

            <Text style={[s.label, { marginTop: 14 }]}>Confirm Password</Text>
            <PwInput value={pw2} onChange={setPw2} placeholder="Repeat your password" />

            <TouchableOpacity onPress={submit} disabled={busy} activeOpacity={0.85} style={{ marginTop: 20 }}>
              <LinearGradient
                colors={['#a8d8ea', '#f8c0c8']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={s.submitBtn}
              >
                {busy
                  ? <ActivityIndicator color="white" />
                  : <Text style={s.submitTxt}>Create Account</Text>}
              </LinearGradient>
            </TouchableOpacity>

            <View style={s.switchRow}>
              <Text style={s.switchTxt}>Already have an account? </Text>
              <TouchableOpacity onPress={() => { onClose(); onSwitchLogin(); }}>
                <Text style={[s.switchLink, { color: '#f8c0c8' }]}>Log In</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Main Welcome Screen ───────────────────────────────────────
export function WelcomeScreen({ onGetStarted }: Props) {
  const { signInWithGoogle } = useAuth();
  const [showLogin, setShowLogin]   = useState(false);
  const [showSignup, setShowSignup] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleGoogle = async () => {
    setGoogleBusy(true);
    const { error } = await signInWithGoogle();
    setGoogleBusy(false);
    if (error && error !== 'Cancelled') {
      crossAlert('Google Sign In Failed', error);
    } else if (!error) {
      onGetStarted();
    }
  };

  return (
    <SafeAreaView style={s.root}>
      <LinearGradient
        colors={['#fff0f4', '#e8f6fb', '#ffffff']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={s.center}>
        {/* Logo */}
        <LinearGradient
          colors={['#f9c4ce', '#a8d8ea']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={s.logoBox}
        >
          <AppIcon size={96} />
        </LinearGradient>

        {/* Title */}
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Text style={s.appName}>Dressify</Text>
          <Text style={s.tagline}>Your magical closet awaits!</Text>
        </View>

        {/* Buttons */}
        <View style={{ width: '100%', gap: 12 }}>
          <TouchableOpacity onPress={() => setShowLogin(true)} activeOpacity={0.85}>
            <LinearGradient colors={['#f8c0c8', '#f8c0c8']} style={s.primaryBtn}>
              <Text style={s.primaryTxt}>Log In</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setShowSignup(true)} activeOpacity={0.85}>
            <LinearGradient colors={['#a8d8ea', '#a8d8ea']} style={s.primaryBtn}>
              <Text style={s.primaryTxt}>Sign Up</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Divider */}
        <View style={s.dividerRow}>
          <View style={s.dividerLine} />
          <Text style={s.dividerTxt}>Or join with</Text>
          <View style={s.dividerLine} />
        </View>

        {/* Google button */}
        <TouchableOpacity
          onPress={handleGoogle}
          disabled={googleBusy}
          style={s.googleCircle}
          activeOpacity={0.8}
        >
          {googleBusy
            ? <ActivityIndicator color="#4285F4" />
            : <GIcon />}
        </TouchableOpacity>
      </View>

      <LoginModal
        visible={showLogin}
        onClose={() => setShowLogin(false)}
        onSuccess={onGetStarted}
        onSwitchSignup={() => setShowSignup(true)}
        onGoogle={handleGoogle}
      />
      <SignupModal
        visible={showSignup}
        onClose={() => setShowSignup(false)}
        onSuccess={onGetStarted}
        onSwitchLogin={() => setShowLogin(true)}
        onGoogle={handleGoogle}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff5f8' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 28 },
  logoBox: {
    width: 148, height: 148, borderRadius: 40,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#e8a0b0', shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45, shadowRadius: 24, elevation: 12,
  },
  appName: { fontSize: 52, color: '#5c474a', fontFamily: 'PlusJakartaSans_700Bold', letterSpacing: -1 },
  tagline: { fontSize: 17, color: '#8b7b7e', fontFamily: 'PlusJakartaSans_500Medium' },
  primaryBtn: {
    height: 56, borderRadius: 100, alignItems: 'center', justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 6,
  },
  primaryTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, letterSpacing: 0.5 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', width: '100%', gap: 12 },
  dividerLine: { flex: 1, height: 1, backgroundColor: 'rgba(92,71,74,0.15)' },
  dividerTxt: { fontSize: 13, color: '#8b7b7e', fontFamily: 'PlusJakartaSans_500Medium' },
  googleCircle: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: 'white',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1, shadowRadius: 10, elevation: 5,
  },
  // Modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: 'white', borderRadius: 28, width: '100%', maxWidth: 420, overflow: 'hidden', maxHeight: height * 0.9 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 20 },
  cardTitle: { fontSize: 22, color: 'white', fontFamily: 'PlusJakartaSans_700Bold' },
  closeBtn: { padding: 4 },
  cardBody: { padding: 24, gap: 0 },
  googleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, borderWidth: 2, borderColor: '#e5e7eb', borderRadius: 12, padding: 14, marginBottom: 18 },
  googleTxt: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 15 },
  errBox: { backgroundColor: '#fef2f2', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#fecaca', marginBottom: 14 },
  errTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#dc2626' },
  successBox: { backgroundColor: '#f0fdf4', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#bbf7d0', marginBottom: 14 },
  successTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#16a34a' },
  label: { fontSize: 13, color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', marginBottom: 8 },
  iconL: { position: 'absolute', left: 14, top: 15, zIndex: 1 },
  iconR: { position: 'absolute', right: 14, top: 15, zIndex: 1 },
  input: {
    borderWidth: 2, borderColor: '#e5e7eb', borderRadius: 12,
    paddingVertical: 14, paddingRight: 14,
    fontSize: 15, color: '#111827', backgroundColor: '#f9fafb',
    fontFamily: 'PlusJakartaSans_400Regular',
  },
  submitBtn: {
    height: 56, borderRadius: 100, alignItems: 'center', justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,
  },
  submitTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, letterSpacing: 0.5 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 16, paddingBottom: 4 },
  switchTxt: { fontSize: 14, color: '#6b7280', fontFamily: 'PlusJakartaSans_400Regular' },
  switchLink: { fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold' },
});

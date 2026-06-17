// src/components/ResetPasswordScreen.tsx
import { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  TextInput, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Lock, Eye, EyeOff } from 'lucide-react-native';
import { supabase } from '../services/supabase';

interface Props {
  accessToken: string;
  refreshToken: string;
  onDone: () => void;
}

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
        {show ? <EyeOff size={18} color="#9ca3af" /> : <Eye size={18} color="#9ca3af" />}
      </TouchableOpacity>
    </View>
  );
}

export function ResetPasswordScreen({ accessToken, refreshToken, onDone }: Props) {
  const [pw, setPw]   = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState('');
  const [success, setSuccess] = useState(false);

  const submit = async () => {
    const pwValid = /^(?=.*[a-zA-Z])(?=.*\d).{8,}$/;
    if (!pwValid.test(pw)) {
      setErr('Password must be at least 8 characters and include both letters and numbers');
      return;
    }
    if (pw !== pw2) { setErr('Passwords do not match'); return; }

    setBusy(true); setErr('');
    const { error: sessErr } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (sessErr) { setBusy(false); setErr(sessErr.message); return; }

    const { error } = await supabase.auth.updateUser({ password: pw });
    await supabase.auth.signOut();
    setBusy(false);

    if (error) { setErr(error.message); return; }

    // Clear the URL hash so a page refresh doesn't re-trigger recovery
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname);
    }
    setSuccess(true);
  };

  if (success) {
    return (
      <SafeAreaView style={s.root}>
        <LinearGradient
          colors={['#fff0f4', '#e8f6fb', '#ffffff']}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={s.center}>
          <LinearGradient
            colors={['#f9c4ce', '#a8d8ea']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={s.iconBox}
          >
            <Lock size={36} color="white" />
          </LinearGradient>
          <Text style={s.title}>Password Updated!</Text>
          <Text style={s.subtitle}>You can now log in with your new password.</Text>
          <TouchableOpacity onPress={onDone} activeOpacity={0.85} style={{ marginTop: 32, width: '100%' }}>
            <LinearGradient
              colors={['#f8c0c8', '#a8d8ea']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={s.btn}
            >
              <Text style={s.btnTxt}>Back to Login</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root}>
      <LinearGradient
        colors={['#fff0f4', '#e8f6fb', '#ffffff']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={s.center}
      >
        <LinearGradient
          colors={['#f9c4ce', '#a8d8ea']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={s.iconBox}
        >
          <Lock size={36} color="white" />
        </LinearGradient>

        <Text style={s.title}>Set New Password</Text>
        <Text style={s.subtitle}>Choose a strong password for your account</Text>

        <View style={s.form}>
          {!!err && (
            <View style={s.errBox}>
              <Text style={s.errTxt}>{err}</Text>
            </View>
          )}

          <Text style={s.label}>New Password</Text>
          <PwInput value={pw} onChange={setPw} placeholder="At least 8 characters, letters & numbers" />

          <Text style={[s.label, { marginTop: 16 }]}>Confirm Password</Text>
          <PwInput value={pw2} onChange={setPw2} placeholder="Repeat your password" />

          <TouchableOpacity onPress={submit} disabled={busy} activeOpacity={0.85} style={{ marginTop: 24 }}>
            <LinearGradient
              colors={['#f8c0c8', '#a8d8ea']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={s.btn}
            >
              {busy
                ? <ActivityIndicator color="white" />
                : <Text style={s.btnTxt}>Update Password</Text>}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff5f8' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  iconBox: {
    width: 80, height: 80, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#e8a0b0', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4, shadowRadius: 16, elevation: 10,
    marginBottom: 24,
  },
  title: { fontSize: 28, color: '#5c474a', fontFamily: 'PlusJakartaSans_700Bold', letterSpacing: -0.5 },
  subtitle: { fontSize: 15, color: '#8b7b7e', fontFamily: 'PlusJakartaSans_500Medium', marginTop: 8, textAlign: 'center' },
  form: { width: '100%', marginTop: 32 },
  errBox: { backgroundColor: '#fef2f2', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#fecaca', marginBottom: 14 },
  errTxt: { fontSize: 13, fontFamily: 'PlusJakartaSans_500Medium', color: '#dc2626' },
  label: { fontSize: 13, color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', marginBottom: 8 },
  iconL: { position: 'absolute', left: 14, top: 15, zIndex: 1 },
  iconR: { position: 'absolute', right: 14, top: 15, zIndex: 1 },
  input: {
    borderWidth: 2, borderColor: '#e5e7eb', borderRadius: 12,
    paddingVertical: 14, paddingRight: 14,
    fontSize: 15, color: '#111827', backgroundColor: '#f9fafb',
    fontFamily: 'PlusJakartaSans_400Regular',
  },
  btn: {
    height: 56, borderRadius: 100, alignItems: 'center', justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,
  },
  btnTxt: { color: 'white', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, letterSpacing: 0.5 },
});

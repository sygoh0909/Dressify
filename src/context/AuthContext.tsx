// src/context/AuthContext.tsx
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { supabase } from '../services/supabase';
import { API_BASE_URL } from '../services/api';

WebBrowser.maybeCompleteAuthSession();

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, name: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]       = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        // Stale / invalid token in storage — clear it and treat as logged out
        supabase.auth.signOut();
        setSession(null);
        setUser(null);
      } else {
        setSession(data.session);
        setUser(data.session?.user ?? null);
      }
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, sess) => {
      if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
        setSession(sess);
        setUser(sess?.user ?? null);
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
      } else {
        setSession(sess);
        setUser(sess?.user ?? null);
      }
      setLoading(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // ── Email Sign Up ──────────────────────────────────────────
  const signUp = async (email: string, password: string, name: string) => {
    const redirectUrl = AuthSession.makeRedirectUri();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { full_name: name }, emailRedirectTo: redirectUrl },
    });
    if (error) return { error: error.message };
    // Supabase returns a user with identities=[] when email is already registered
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      return { error: 'ALREADY_REGISTERED' };
    }
    return { error: null };
  };

  // ── Email Sign In ──────────────────────────────────────────
  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    return { error: error?.message ?? null };
  };

  // ── Google Sign In ─────────────────────────────────────────
  // In Expo Go we MUST use the exp:// redirect, not dressify://
  // makeRedirectUri() automatically picks the right one based on
  // whether you are in Expo Go or a standalone build.
  const signInWithGoogle = async () => {
    try {
      // This returns exp://xxx.xxx.xxx.xxx:8081 in Expo Go
      // and dressify:// in a real build
      const redirectUrl = AuthSession.makeRedirectUri();

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        },
      });

      if (error) return { error: error.message };
      if (!data.url) return { error: 'No OAuth URL returned from Supabase' };

      // Open Google login in a browser popup
      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectUrl,
      );

      if (result.type === 'cancel' || result.type === 'dismiss') {
        return { error: 'Cancelled' };
      }

      if (result.type === 'success' && result.url) {
        // Tokens come back in the URL fragment: #access_token=...&refresh_token=...
        const rawUrl  = result.url;
        const hash    = rawUrl.includes('#') ? rawUrl.split('#')[1] : rawUrl.split('?')[1] ?? '';
        const params  = new URLSearchParams(hash);

        const accessToken  = params.get('access_token');
        const refreshToken = params.get('refresh_token');

        if (accessToken && refreshToken) {
          const { error: sessErr } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessErr) return { error: sessErr.message };
          return { error: null };
        }

        // Sometimes Supabase returns an error in the URL instead
        const errDesc = params.get('error_description') ?? params.get('error');
        if (errDesc) return { error: decodeURIComponent(errDesc) };
      }

      return { error: 'Google sign-in did not complete' };
    } catch (e: any) {
      return { error: e?.message ?? 'Unexpected error during Google sign-in' };
    }
  };

  // ── Reset Password ──────────────────────────────────────────
  const resetPassword = async (email: string) => {
    const trimmed = email.trim().toLowerCase();

    // Check if email is associated with an account
    try {
      const res = await fetch(`${API_BASE_URL}/auth/check-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json();
      if (!data.exists) {
        return { error: 'No account found with this email address' };
      }
    } catch {
      return { error: 'Unable to verify email. Please try again.' };
    }

    // Email exists — send the reset link
    const redirectUrl = AuthSession.makeRedirectUri();
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo: redirectUrl,
    });
    return { error: error?.message ?? null };
  };

  // ── Sign Out ───────────────────────────────────────────────
  // Clears the Supabase session — onAuthStateChange fires and
  // sets user/session to null, which App.tsx watches to redirect
  const signOut = async () => {
    await supabase.auth.signOut();
    // Manually clear state in case the listener is slow
    setUser(null);
    setSession(null);
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signUp, signIn, signInWithGoogle, resetPassword, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};

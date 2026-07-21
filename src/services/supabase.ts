// src/services/supabase.ts
// ─────────────────────────────────────────────
// 1. Go to https://supabase.com → your project
// 2. Settings → API → copy URL and anon key
// 3. Paste them below
// ─────────────────────────────────────────────
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const SUPABASE_URL = 'https://ifqkrluvzhcpwkudcsfe.supabase.co';   // ← replace
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlmcWtybHV2emhjcHdrdWRjc2ZlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5NTM4MTgsImV4cCI6MjA5MjUyOTgxOH0.LHOFeqqLgPSE8xjyMhQVl1dpY0Szqcp34SZK5huo7ZE';                 // ← replace

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

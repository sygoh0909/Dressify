-- ═══════════════════════════════════════════════════════════
-- DRESSIFY — Supabase Database Setup
-- Run this entire file in: Supabase → SQL Editor → Run
-- ═══════════════════════════════════════════════════════════

-- 1. User profiles (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Clothing items
CREATE TABLE IF NOT EXISTS clothing_items (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  sub_category TEXT,
  image_url TEXT DEFAULT '',
  colors JSONB DEFAULT '[]',
  seasons JSONB DEFAULT '[]',
  occasions JSONB DEFAULT '[]',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_clothing_user ON clothing_items(user_id);

-- 3. Outfit schedule (calendar)
CREATE TABLE IF NOT EXISTS outfit_schedule (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  outfit_name TEXT NOT NULL,
  outfit_type TEXT DEFAULT 'saved',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_schedule_user ON outfit_schedule(user_id, date);

-- 4. User style preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  styles JSONB DEFAULT '[]',
  colors JSONB DEFAULT '[]',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────────────
-- Row Level Security (RLS) — users can only see their own data
-- ─────────────────────────────────────────────────────────────
ALTER TABLE user_profiles    ENABLE ROW LEVEL SECURITY;
ALTER TABLE clothing_items   ENABLE ROW LEVEL SECURITY;
ALTER TABLE outfit_schedule  ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- user_profiles policies
CREATE POLICY "Users can view own profile"   ON user_profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON user_profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON user_profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- clothing_items policies
CREATE POLICY "Users can view own items"   ON clothing_items FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own items" ON clothing_items FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own items" ON clothing_items FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own items" ON clothing_items FOR DELETE USING (auth.uid() = user_id);

-- outfit_schedule policies
CREATE POLICY "Users can view own schedule"   ON outfit_schedule FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own schedule" ON outfit_schedule FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own schedule" ON outfit_schedule FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own schedule" ON outfit_schedule FOR DELETE USING (auth.uid() = user_id);

-- user_preferences policies
CREATE POLICY "Users can view own prefs"   ON user_preferences FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can upsert own prefs" ON user_preferences FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own prefs" ON user_preferences FOR UPDATE USING (auth.uid() = user_id);

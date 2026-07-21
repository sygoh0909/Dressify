# Dressify

A React Native mobile app for managing your wardrobe, building outfits, and planning what to wear. Built with Expo and backed by a Python FastAPI server and Supabase.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Screens](#screens)
- [Services & API](#services--api)
- [Authentication](#authentication)
- [Data Model](#data-model)
- [Constants & Configuration](#constants--configuration)
- [Getting Started](#getting-started)
- [EAS Build (Cloud Builds)](#eas-build-cloud-builds)

---

## Overview

Dressify lets users digitise their wardrobe by photographing clothing items, then uses AI (NVIDIA Nemotron Nano 12B V2 VL via OpenRouter for primary vision classification + CLIP zero-shot fallback + dual-model background removal with u2net and ISNet-general-use) to automatically detect the category, sub-category, occasion, and colours of each piece. Users can mix and match items on a virtual canvas, get swipeable outfit recommendations personalised by occasion, colour, and style preferences, save outfits to a calendar, and track favourites — all synced to the cloud via Supabase.

---

## Features

| Feature | Description |
|---|---|
| **Wardrobe management** | Add, edit, delete clothing items with photo, category, colours, occasions, and notes; rotate photos before saving if they appear sideways |
| **AI item detection** | NVIDIA Nemotron Nano 12B V2 VL via OpenRouter (primary) classifies category, sub-category, colours, pattern, and occasion from the image; falls back to local CLIP (openai/clip-vit-base-patch32) zero-shot classification if Nemotron is unavailable (rate-limited, no API key, or timeout) |
| **Image quality checks** | Automatic blur, brightness, exposure, and resolution scoring — low-quality photos are rejected with actionable feedback |
| **Background removal** | Local rembg with dual-model strategy — u2net runs first (fast), then if sleeves/edges are lost (detected via mask uncertainty + width analysis), retries with ISNet-general-use for better segmentation; if both models fail, the image is rejected with a retake prompt; uses alpha matting for lighter garments and binary mask with hole-filling for dark/patterned garments where alpha matting fails (prevents colour corruption on dark items) |
| **HEIC/HEIF support** | iPhone HEIC photos are accepted natively — backend uses `pillow-heif` to decode them before processing; frontend detects the extension and sets the correct MIME type so the file is sent correctly |
| **Person detection** | CLIP-based content classification detects people (including mirror selfies and body shots without visible face) and prompts retake with clothing only |
| **Non-clothing object rejection** | CLIP detects food, electronics, furniture, animals, and random objects — only accepts clothing photos |
| **Multi-item detection** | Multi-strategy detection catches when multiple garments are in one photo: (1) horizontal alpha gap analysis on bg-removed image, (2) connected component analysis via scipy, (3) width constriction detection, (4) colour split analysis between upper/lower halves, (5) original-image background gap and coverage constriction detection for same-colour items (e.g. black shirt + black shorts on a light surface); skips false positives on legitimate one-piece garments like overalls |
| **Garment visibility check** | Checks coverage (min 8%), edge cropping (top/bottom/sides), and garment size — warns if item is cut off or too distant |
| **CLIP classification** | Zero-shot image-text matching classifies garments into 5 main categories (Tops, Bottoms, Dresses, Jumpsuits, Outerwear) with 25 sub-categories; multi-layer post-correction uses garment silhouette (aspect ratio, waist pinch, leg detection, bodice detection) to distinguish dresses from skirts, rompers from skirts, tops from dresses, tank tops from overalls, and shorts from skirts; focused 4-way CLIP refinement distinguishes T-Shirts from Tank Tops, Vests, and Blouses using fabric/neckline/sleeve cues; Jumpsuit/Romper classifications trigger a multi-item verification guard (colour split + original-image gap analysis) to reject stacked separate items misidentified as one-pieces (Overalls excluded from this check); Dress→Jumpsuit leg-shape override requires minimum jumpsuit CLIP confidence (>5%) to prevent false conversions on draped fabrics; returns empty for low confidence so users can pick manually |
| **Colour extraction** | K-means++ clustering (k=6) on opaque garment pixels with HSV-aware colour matching; only reports colours with significant coverage (20%+) — minor accents are ignored; maps to 16 named colours using hue/saturation/value rules to avoid confusing similar-looking colours (e.g. red vs black, pink vs brown) |
| **Pattern detection** | Detects Solid, Striped, Floral, Graphic, or Patterned via channel/row/col variance |
| **Occasion detection** | CLIP-based occasion inference detects suitable occasions (Casual, Work, Formal, Party, Sports, Travel, Festive) from the garment's visual style, boosted by subcategory rules |
| **Style inference** | Automatic style tagging (Casual, Formal, Minimalist, Streetwear, Romantic, Sporty) based on sub-category and detected colours |
| **Batch upload** | Select up to 20 photos at once; analysed with controlled concurrency (2 at a time) to prevent backend overload; 90-second timeout with exponential backoff retries; reviewed before saving |
| **Mix & Match canvas** | Drag clothing items onto a freeform canvas to compose outfits; bg-removed images cached across sessions |
| **Smart outfit recommendations** | Client-side outfit builder scores combinations by colour harmony, formality matching, style affinity, and palette preference; when no filters are selected, user's saved preferences automatically boost matching items; discarded outfits are tracked and gently penalised in future scoring (−5 per discard, capped at −20) so rejected combos appear less often without being fully blocked |
| **Occasion-aware filtering** | Hard garment-type exclusion rules: Formal excludes shorts/T-shirts; Date Night excludes casual/sporty; Workout whitelists activewear only |
| **Colour palette filter** | Pick a colour palette (Neutrals, Pastels, Jewel Tones, Earth Tones, Monochrome, Bright & Bold) before generating; if no match, similar colours are suggested |
| **Style preference integration** | User's saved style preferences (from onboarding or profile) influence outfit scoring via subtype affinity mapping |
| **Colour harmony scoring** | Outfit pairs scored on neutral pairing, complementary harmony, and similar-colour matching |
| **Formality matching** | Subtype-level formality scores (0–4 scale) ensure outfit pieces are at compatible dress levels |
| **Outfit calendar** | Schedule up to 2 outfits per day on any date (past or future); colour-coded labels distinguish Mix & Match (blue) from Recommendation (pink); optimistic UI updates for instant feedback; plans persist to Supabase and reload on app restart; "Upcoming Outfits" shows the next 5 planned dates from today onwards |
| **Favourites** | Heart outfits from the swipe screen; they persist to Supabase as favourite outfits |
| **Profile** | Display name, avatar (uploaded to Supabase Storage, URL synced to both auth metadata and `user_profiles` table), wardrobe stats, editable name/email/password |
| **Style preferences (Profile)** | View and edit style types and colour palettes directly from Profile > Preferences without re-running onboarding |
| **Help & Support** | In-app FAQ accordion with 8 common questions, plus a feedback form with category selection (General / Bug Report / Feature Request) |
| **Authentication** | Email/password sign-up & login (password must be at least 8 characters and include both letters and numbers), Google OAuth, forgot password with email recovery link and dedicated "Set New Password" screen, email confirmation deep links |
| **Onboarding** | First-login style preferences screen (style type + colour palette, 2 steps) with a **Skip for now** button — per-user via AsyncStorage; also checks Supabase for existing preferences so returning users on a new device are not shown onboarding again |
| **Bootstrap endpoint** | Single `/user/bootstrap` API call loads wardrobe items, saved outfits, and favourites at once for fast app startup |
| **Cross-platform alerts** | All confirmation dialogs and error messages use a `crossAlert` utility that renders native `Alert.alert` on mobile and `window.confirm`/`window.alert` on web — ensuring dialogs are never silently swallowed |
| **Offline-ready caching** | Wardrobe data cached in AsyncStorage for instant display; fresh data loaded in background |
| **Cascading delete** | Deleting an item also removes related outfits, favourites, and calendar events with user confirmation |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | React Native 0.81.5 via Expo SDK 54 |
| **Language** | TypeScript |
| **Navigation** | Custom stack router in `App.tsx` (no React Navigation) |
| **Auth** | Supabase Auth — email/password + Google OAuth via `expo-auth-session` |
| **Database** | Supabase (Postgres) — wardrobe items, saved outfits, favourites, calendar events, user preferences |
| **Storage** | Supabase Storage bucket `wardrobe-images` for clothing photos |
| **Local persistence** | `@react-native-async-storage/async-storage` for session flags, wardrobe cache, notification settings, and outfit discard history |
| **Notifications** | `expo-notifications` — local scheduled notifications for outfit reminders (no push server required) |
| **Safe areas** | `react-native-safe-area-context` — handles device safe area insets for status bar and gesture bar |
| **AI / detection** | NVIDIA Nemotron Nano 12B V2 VL via OpenRouter API (primary vision clothing classifier); CLIP ViT-B/32 (Hugging Face `transformers` + PyTorch) as fallback for zero-shot classification, person detection, and occasion inference; rembg (u2net + ISNet-general-use fallback + alpha matting) for background removal; NumPy/Pillow/colorsys for HSV-aware colour extraction |
| **Backend** | Python FastAPI server — URL configured in `src/services/env.ts` (local IP for same-network, ngrok for remote/cross-network); serialized ML inference with threading lock for batch stability |
| **Image display** | `expo-image` with memory + disk caching for fast wardrobe loading |
| **Image picking** | `expo-image-picker` — camera and gallery, single and multi-select |
| **Image rotation** | `expo-image-manipulator` — rotate photos 90° at a time before saving; handles local files, data URIs (bg-removed PNGs), and remote URLs; preserves transparency |
| **Performance** | `expo-image` with memory+disk caching replaces React Native Image; FlatList virtualization with `removeClippedSubviews`, `windowSize=5`, `maxToRenderPerBatch=8`; backend downscales images to 1024px before rembg processing |
| **Fonts** | Plus Jakarta Sans (400, 500, 600, 700) via `@expo-google-fonts` |
| **Icons** | `lucide-react-native` |
| **Gradients** | `expo-linear-gradient` |

---

## Project Structure

```
dressify-app/
├── App.tsx                          # Root component — auth state, page router, shared state, caching
├── index.ts                         # Entry point (registerRootComponent)
├── metro.config.js                  # Metro config — disables ESM for @supabase packages
├── app.json                         # Expo config — bundle ID, scheme, permissions, icons
├── eas.json                         # EAS Build profiles (development, preview, production)
├── SYSTEM_EXPLANATION.md            # Detailed page-by-page system walkthrough (technical + non-technical)
├── assets/
│   ├── icon.png                     # App icon — shirt silhouette on pink-blue gradient card
│   ├── adaptive-icon.png            # Android adaptive icon
│   ├── splash-icon.png              # Splash screen image
│   └── favicon.png                  # Web favicon
│
├── backend/
│   ├── main.py                      # FastAPI app entry point + /auth/check-email endpoint
│   ├── auth.py                      # JWT / x-user-id authentication dependency
│   ├── db.py                        # Supabase database layer (wardrobe, outfits, calendar, etc.)
│   ├── schema.sql                   # SQL to create all tables in Supabase
│   ├── .env.example                 # Template for backend environment variables
│   └── routers/
│       ├── wardrobe.py              # /wardrobe/items CRUD
│       ├── saved_outfits.py         # /saved-outfits CRUD + /saved-outfits/favourites CRUD
│       ├── calendar.py              # /calendar/schedule, GET /calendar, DELETE /calendar/:id
│       ├── scan.py                  # /scan/analyze, /scan/add-and-analyze, /scan/remove-bg, /scan/remove-bg-from-url, /scan/check-quality, /scan/upload-and-analyze
│       ├── preferences.py           # /user/preferences, /user/profile-stats, /user/bootstrap
│       └── outfits.py               # /outfits/recommend (server-side outfit recommendation engine)
│
└── src/
    ├── components/
    │   ├── WelcomeScreen.tsx         # Landing page — login, sign-up, Google auth modals
    │   ├── StylePreferencesScreen.tsx # First-login onboarding — style type + colour palette
    │   ├── HomePage.tsx              # Main feed — wardrobe grid, item detail, add/edit/delete, add-items popup
    │   ├── AddItemsPage.tsx          # Single item add/edit + batch review screen
    │   ├── WardrobePage.tsx          # Mix & Match canvas with draggable outfit builder
    │   ├── OutfitRecommendationsSwipe.tsx  # Swipeable outfit cards with scoring & filters
    │   ├── CalendarPage.tsx          # Monthly calendar for scheduling outfits (DB-persisted)
    │   ├── ResetPasswordScreen.tsx    # Set new password screen (shown after clicking recovery link)
    │   ├── ProfilePage.tsx           # User profile, stats, saved/fav outfits, prefs, help
    │   ├── BottomNavigation.tsx      # Shared bottom tab bar (5 tabs)
    │   └── figma/
    │       └── ImageWithFallback.tsx # Image component with error fallback
    │
    ├── context/
    │   └── AuthContext.tsx           # React context wrapping Supabase auth
    │
    ├── services/
    │   ├── supabase.ts               # Supabase client (URL, anon key; AsyncStorage on native, localStorage on web)
    │   ├── env.ts                    # Backend URL config (toggle between local IP and ngrok)
    │   ├── api.ts                    # All HTTP calls to the Python backend + Supabase storage
    │   ├── storage.ts                # AsyncStorage helpers for onboarding flags + wardrobe cache
    │   ├── alert.ts                  # Cross-platform alert utility (native Alert on mobile, window.confirm/alert on web)
    │   ├── notifications.ts          # Local notification scheduling, permissions, and reminder time management
    │   └── rotateImage.ts            # Image rotation utility — handles data URIs, local files, and remote URLs; rotates via expo-image-manipulator preserving PNG transparency
    │
    └── constants/
        └── wardrobe.ts               # Categories, sub-categories, colours, occasions, sample data
```

---

## Screens

### WelcomeScreen
The entry screen shown to unauthenticated users. Contains the Dressify logo card (shirt icon on a pink-to-blue gradient), a **Log In** button, a **Sign Up** button, and a Google sign-in circle. Both email flows open modal sheets with form validation. The sign-up modal validates that the password is at least 8 characters and contains both letters and numbers. The login modal includes a **Forgot Password** link that verifies the email exists before sending a Supabase password reset link — a green inline banner confirms the email was sent (works on both mobile and web, unlike Alert which is silent on web). After successful login or sign-up, the root router checks whether the user has seen the style preferences screen.

### ResetPasswordScreen
Shown when the user clicks a password recovery link from their email. Displays a gradient lock icon, "Set New Password" title, and two password inputs (new + confirm) with show/hide toggles. Validates the same rules as sign-up (8+ characters, letters and numbers, matching). On submit, authenticates with the stored recovery tokens, updates the password, then signs out — ensuring the user must log in again with the new credentials. After success, displays a confirmation screen with a "Back to Login" button that navigates to the welcome page.

### StylePreferencesScreen
A two-step onboarding flow shown once per user after the first login.
- **Step 1** — Select one or more style archetypes (Casual, Formal, Minimalist, Streetwear, Romantic, Sporty)
- **Step 2** — Select preferred colour palettes (Neutrals, Pastels, Jewel Tones, Earth Tones, Monochrome, Bright & Bold)

Progress is tracked with a gradient progress bar. Completion is stored per-user in AsyncStorage via `markStylePrefsSeen(userId)` so it never shows again for that user on that device. Preferences are also saved to Supabase for server-side persistence.

### HomePage
The main screen after login. Shows a grid of all wardrobe items with search and category filtering. Tapping an item opens a detail sheet showing the image, category, colours, occasions, and options to edit or delete. A floating `+` button opens an add-items popup with two options:
- **Take Photo** — opens the camera (single item)
- **Upload from Gallery** — opens the gallery with multi-select enabled (select 1 photo for single mode, 2–20 for batch mode)

All paths route to `AddItemsPage` with either `imageUri` (single) or `batchImageUris` (multiple). Other screens (Mix & Match, Outfit Recommendations) redirect to this page with the popup auto-opened when the wardrobe is empty.

Supports bulk delete mode via an edit icon in the header — deleting items cascades to remove related outfits, favourites, and calendar events after user confirmation.

### AddItemsPage
Handles both adding and editing a single item, and the batch review flow.

**Single mode** — displays the selected photo and immediately:
1. Calls the backend `/scan/add-and-analyze` which runs the full detection pipeline:
   - Image quality check (blur, brightness, resolution, colour variance)
   - CLIP content classification (rejects people, mirror selfies, non-clothing objects)
   - Background removal (rembg u2net + ISNet-general-use fallback + alpha matting; rejects if garment blends with background)
   - Multi-item detection (vertical alpha gap analysis)
   - Garment visibility check (coverage, cropping, size)
   - CLIP zero-shot category classification (Tops, Bottoms, Dresses, Jumpsuits, Outerwear + sub-categories)
   - Multi-layer shape-based post-correction (silhouette analysis distinguishes dresses/rompers/skirts/tops/overalls)
   - CLIP occasion detection (Casual, Work, Formal, Party, Sports, Travel, Festive)
   - HSV-aware colour extraction (K-means++ clustering, only dominant colours reported)
2. Simultaneously calls `/scan/remove-bg-from-url` to get a transparent PNG for storage

If the backend detects a person, multiple items, or poor visibility, a specific friendly message is shown with a **Retake** button prompting the user to correct the issue.

The user can manually fill in or correct any field. A **rotate button** (bottom-left of the image preview) allows rotating the photo 90° clockwise — useful when gallery photos appear sideways. The rotate button is greyed out while background removal is in progress; once complete, rotation is applied directly to the bg-removed PNG (preserving transparency) via `expo-image-manipulator` before upload. When editing an existing item, the remote image is downloaded, rotated, and re-uploaded. Save uploads the bg-removed image to Supabase Storage and writes the item to the database.

**Batch mode** (`BatchReviewScreen`) — shows a scrollable list of cards, one per photo. Images are analysed with controlled concurrency (2 at a time) to avoid overloading the backend. Each card shows a thumbnail, detected name/category (editable), and can be expanded to adjust sub-category, colours, and more. Items can be skipped. "Save All" saves each ready item sequentially with progress feedback.

**Edit mode** — pre-fills all fields from the existing item. A trash icon in the header triggers a delete confirmation with cascade warning.

### WardrobePage (Mix & Match)
A drag-and-drop outfit canvas. The top half is a dashed-border canvas where clothing items appear with backgrounds removed. The bottom half is a scrollable grid of wardrobe items filtered by category tab.

- Tapping an item adds it to the canvas in a pre-defined slot position (top, bottom, shoes, bag, etc.)
- Items on the canvas are freely draggable
- Background-removed URIs are cached in `App.tsx` so navigating away and back does not re-fetch
- Smart suggestion pills appear below the canvas (e.g. "Add shoes" after placing a top)
- If the wardrobe is empty for a category, an "Add clothes" button navigates to the Home page with the add-items popup auto-opened
- The Save button opens a modal to name and save the outfit to Supabase
- The Schedule button routes to `CalendarPage` with the current outfit pre-filled

### OutfitRecommendationsSwipe
A Tinder-style outfit recommendation screen. Outfits are built client-side by a scoring algorithm that combines real wardrobe items into complete looks.

**Scoring factors:**
- Colour harmony (neutral pairing, complementary colours, similar colours)
- Formality matching (subtype-level scores 0–4 ensure tops/bottoms/shoes are at compatible dress levels)
- Style affinity (user's saved style preferences boost matching subtypes)
- Palette preference (user's colour palettes boost items in preferred colour families)
- Discard history penalty (−5 per previous discard of same combo, max −20 — nudges rejected outfits lower without eliminating them)

**Dress + outerwear rule** — when a Dress is the main piece, Vests are excluded from outerwear pairing (only Jackets, Coats, Blazers, etc. are allowed) to avoid awkward combinations.

A wardrobe item count banner at the top navigates to the Home page (with add-items popup) if the user needs more items.

**Filter phase** — choose an occasion, style, and/or colour palette before generating. All filters are optional — if nothing is selected, saved user preferences (from profile/onboarding) are used for soft scoring (+25 style match, +20 colour match):
- **Occasion filter** (Casual, Formal, Party, Date Night, Workout) — applies garment-type exclusion rules:
  - Formal: excludes Shorts, T-Shirt, Tank Top, Hoodie, Joggers, Leggings
  - Date Night: excludes Shorts, Joggers, Leggings, Hoodie, T-Shirt, Tank Top
  - Party: excludes Joggers, Leggings, Hoodie
  - Workout: whitelist only — T-Shirt, Tank Top, Hoodie, Shorts, Leggings, Joggers, Sneakers
- **Style filter** (Casual, Formal, Minimalist, Streetwear, Romantic, Sporty) — boosts items matching the style's subtype affinity
- **Colour palette filter** (Neutrals, Pastels, Jewel Tones, Earth Tones, Monochrome, Bright & Bold) — filters items by colour family; if no match, similar colours are suggested

**Swiping phase** — swipe right or tap the heart to love an outfit (saves to favourites via Supabase); swipe left or tap X to discard (recorded in AsyncStorage per user — gently penalises that item combination in future scoring so it ranks lower over time). Up to 5 outfits are generated per session.

**Finished phase** — summary of liked outfits with calendar scheduling shortcut. Two action buttons:
- **Get New Suggestions** — regenerates with the same filters
- **Change Filters** — returns to the filter phase to pick different occasion/colour

Recommendation state (queue, index, liked, phase) persists across page navigation via App.tsx state lifting.

### CalendarPage
A monthly calendar view for planning outfits. Tapping a date highlights it and shows a detail panel below with all outfits scheduled for that day. The **Plan Outfit** button opens a modal to pick from saved outfits (Mix & Match saves) or favourites (liked recommendations). Each date supports up to **2 outfits** — planned dates show colour dots indicating outfit type (blue for Mix & Match, pink for Recommendation).

Calendar plans are persisted to Supabase (`calendar_events` table) and reloaded on app restart — plans survive closing and reopening the app. An "Upcoming Outfits" list shows the next 5 planned dates from today onwards. Users can schedule outfits to any date (past or future). Outfits routed in from other screens (e.g. from recommendations or Mix & Match) are automatically scheduled to the selected date with optimistic UI updates — the outfit appears immediately while the backend save happens in the background. When notifications are enabled, a local reminder is scheduled for each planned day at the user's chosen time and cancelled when an outfit is removed.

### ProfilePage
Shows the user's avatar, display name, and email. The avatar is tappable — picking a new photo uploads it to Supabase Storage and saves the public URL to both Supabase Auth user metadata and the `user_profiles` table so it persists across sessions and devices. A **settings icon** in the top-right corner shows a "more settings coming soon" alert (placeholder).

Three stat cards show wardrobe item count, saved outfit count, and favourite count. Tapping Outfits or Favourites opens a list modal with view-detail and delete options.

**Preferences section:**
- **Style Preferences** — opens a full modal to view/edit style types (6 options: Casual, Formal, Minimalist, Streetwear, Romantic, Sporty) and colour palettes (6 palettes with swatch previews); saves directly to Supabase
- **Notifications** — toggle switch enables local outfit reminders; when enabled, a time picker modal lets users set their preferred reminder time (hour + minute in 5-min increments); reminders are scheduled via `expo-notifications` for each planned calendar day at the chosen time; settings persist in AsyncStorage

**Account section:**
- **Edit Profile** — modal with display name, email, and password change (requires current password verification); changes are saved to both Supabase Auth metadata and the `user_profiles` table; any DB write error is surfaced inline in the modal rather than silently discarded
- **Privacy & Terms** — shows a "coming soon" alert (placeholder for future privacy policy and T&Cs)

**Support section:**
- **Help & Support** — bottom sheet with FAQ accordion (8 questions) + feedback form

A **Log Out** button at the bottom triggers a confirmation alert. Logout clears all in-memory state and navigates to welcome.

---

## Services & API

### `src/services/api.ts`

All communication with the Python backend and Supabase.

**Backend base URL**: configured via `src/services/env.ts` — set `API_URL` to your machine's local IP (same-network) or an ngrok URL (different networks). See the **Configure** section in Getting Started for details.

| Function | Method | Endpoint | Description |
|---|---|---|---|
| `getWardrobeItems` | GET | `/wardrobe/items` | Fetch all items for the logged-in user |
| `addWardrobeItem` | POST | `/wardrobe/items` | Create a new wardrobe item |
| `updateWardrobeItem` | PUT | `/wardrobe/items/:id` | Update an existing item |
| `deleteWardrobeItem` | DELETE | `/wardrobe/items/:id` | Delete an item |
| `getSavedOutfits` | GET | `/saved-outfits` | Fetch saved (Mix & Match) outfits |
| `saveOutfit` | POST | `/saved-outfits` | Save a new outfit |
| `deleteSavedOutfit` | DELETE | `/saved-outfits/:id` | Delete a saved outfit |
| `getFavourites` | GET | `/saved-outfits/favourites` | Fetch favourite (liked) outfits |
| `addFavourite` | POST | `/saved-outfits/favourites` | Save a liked outfit |
| `deleteFavourite` | DELETE | `/saved-outfits/favourites/:id` | Remove a favourite |
| `getUserBootstrap` | GET | `/user/bootstrap` | All user data in one request (items + outfits + favourites) |
| `getProfileStats` | GET | `/user/profile-stats` | Wardrobe count, outfit count, favourite count |
| `getUserPreferences` | GET | `/user/preferences` | Fetch saved style + colour preferences |
| `saveUserPreferences` | POST | `/user/preferences` | Save style + colour preferences |
| `analyzeClothingImage` | POST | `/scan/analyze` | Analyse an image URL or base64 for clothing metadata |
| `removeBgFromUrl` | POST | `/scan/remove-bg-from-url` | Remove background from a public image URL; returns base64 |
| `scheduleOutfit` | POST | `/calendar/schedule` | Save a calendar outfit plan to Supabase (max 2 per day enforced server-side) |
| `getCalendarEvents` | GET | `/calendar` | Fetch all calendar plans for the user |
| `deleteCalendarEvent` | DELETE | `/calendar/:id` | Remove a calendar plan |
| `uploadClothingImage` | — | Supabase Storage | Uploads an image to the `wardrobe-images` bucket — handles `data:` URIs (base64), `blob:`/`http` URIs on web (fetched directly as a Blob), and `file://` URIs on native (read via `expo-file-system`) |
| `uploadCompositeImage` | — | Supabase Storage | Uploads a base64 composite image to `wardrobe-images/outfits/` |

All requests include `x-user-id` and `Authorization: Bearer <token>` headers derived from the active Supabase session.

### `src/services/supabase.ts`

Initialises the Supabase JS client with:
- Project URL and anon key
- `AsyncStorage` as the session storage driver on native (keeps users logged in across app restarts); falls back to `localStorage` on web (`AsyncStorage` is native-only and does not work in a browser)
- `autoRefreshToken: true`, `persistSession: true`
- `detectSessionInUrl: true` on web so OAuth and password recovery redirect tokens are parsed from the URL automatically

### `src/services/storage.ts`

AsyncStorage helpers for lightweight device-local flags and caching:

| Function | Key | Purpose |
|---|---|---|
| `hasSeenStylePrefs` / `markStylePrefsSeen` | `dressify_has_seen_style_prefs_<userId>` | Whether to show onboarding (per-user) |
| `hasOnboarded` / `markOnboarded` | `dressify_has_onboarded` | General onboarding completion |
| `getCachedWardrobe` / `setCachedWardrobe` | `dressify_wardrobe_cache_<userId>` | Cached wardrobe data for instant display on app open |
| `getDiscardHistory` / `recordDiscard` | `dressify_outfit_discards_<userId>` | Tracks how many times each outfit combo was swiped left; used to gently penalise rejected outfits in future recommendations |
| `clearAllAppData` | all keys | Full reset (e.g. factory reset) |

### `src/services/notifications.ts`

Manages local outfit reminder notifications via `expo-notifications`. All settings persist in AsyncStorage.

| Function | Purpose |
|---|---|
| `requestPermissions` | Request notification permissions from the device |
| `getNotifEnabled` / `setNotifEnabled` | Read/write notification enabled state |
| `getReminderTime` / `setReminderTime` | Read/write preferred reminder time (hour + minute, default 08:00) |
| `scheduleOutfitReminder` | Schedule a local notification for a specific outfit on a given date |
| `cancelOutfitReminder` | Cancel a previously scheduled notification by event ID |
| `rescheduleAllReminders` | Cancel all and re-schedule from current plans (called when time changes or toggle is flipped) |
| `cancelAllReminders` | Cancel all scheduled notifications |
| `setupAndroidChannel` | Create the Android notification channel on app start |

---

## Authentication

Authentication is handled in `src/context/AuthContext.tsx` and exposed via the `useAuth()` hook.

**Supported methods:**
- **Email + password** — `signUp(email, password, name)` creates a Supabase user with email confirmation. `signIn(email, password)` logs in directly.
- **Google OAuth** — `signInWithGoogle()` uses `expo-auth-session` to generate a redirect URI compatible with both Expo Go (`exp://...`) and production builds (`dressify://`). Opens a browser session via `expo-web-browser`, then extracts `access_token` and `refresh_token` from the redirect URL fragment and calls `supabase.auth.setSession()`.
- **Forgot password** — `resetPassword(email)` first verifies the email exists via the backend `/auth/check-email` endpoint, then sends a Supabase password reset link with `redirectTo` set via `AuthSession.makeRedirectUri()` (returns `exp://` in Expo Go, `dressify://` in production builds, `http://localhost:8081` on web). After sending, a green inline banner confirms "Check your email for a password reset link." If the email is not registered, a clear error is shown instead of silently sending nothing.
- **Password recovery flow** — when the user clicks the recovery link from their email, `App.tsx` detects `type=recovery` in the URL during bootstrap (via `Linking.getInitialURL()`), stores the tokens without creating a session, clears the URL hash on web, and navigates to `ResetPasswordScreen`. The user enters and confirms a new password; on submit the screen calls `setSession()` → `updateUser({ password })` → `signOut()` in sequence, then shows a success message with a "Back to Login" button. The user must log in again with the new password.
- **Email confirmation deep links** — `App.tsx` listens for incoming URLs via `expo-linking`. When the URL contains `access_token` + `refresh_token` with `type=signup` (from clicking an email confirmation link), the session is set and the user is routed to the app.

**Session lifecycle in `App.tsx`:**
1. On mount, `AuthContext` resolves the persisted session from AsyncStorage
2. `loading` becomes `false` — the bootstrap effect runs
3. Bootstrap first checks the initial URL for a recovery link (`type=recovery`) — if found, stores the tokens (without creating a session) and navigates directly to `ResetPasswordScreen`
4. If a user is logged in and has seen style prefs → navigate to `home`
5. If a user is logged in but hasn't seen prefs → show `StylePreferencesScreen`
6. If no user → stay on `welcome`
7. A separate effect watches `user` changes to handle login/logout transitions (skipped during active recovery flow via a `recoveryInProgress` ref)
8. On login, wardrobe data is loaded via `/user/bootstrap` (cached data shown instantly while fresh data loads)

---

## Data Model

### ClothingItem

```typescript
{
  id: string
  userId?: string
  name: string
  category: string         // one of CATEGORIES
  subCategory?: string     // one of SUB_CATEGORIES[category]
  image: string            // public URL in Supabase Storage
  colors?: string[]        // array of colour names from COLORS
  occasions?: string[]     // array from OCCASIONS (Casual, Work, Formal, Party, Sports, Travel, Festive)
  styles?: string[]        // array of style tags (Casual, Formal, Minimalist, Streetwear, Romantic, Sporty)
  notes?: string
  createdAt?: string
}
```

### SavedOutfit

```typescript
{
  id: string
  userId?: string
  name: string
  itemIds: string[]         // IDs of ClothingItems that make up the outfit
  occasion?: string
  compositeImageUrl?: string
  createdAt?: string
}
```

### CalendarEvent

```typescript
{
  id: string
  userId: string
  date: string              // YYYY-MM-DD
  outfitName: string
  outfitType: string        // 'saved' (Mix & Match) | 'favorite' (Recommendation)
  itemIds?: string[]        // IDs of items in the outfit
  notes?: string
  createdAt?: string
}
```

Multiple events per date are allowed (up to 2 per user per day, enforced server-side).

### UserPreferences

```typescript
{
  styles: string[]          // e.g. ['casual', 'minimalist', 'streetwear'] (from 6 options)
  colors: string[]          // e.g. ['neutrals', 'pastels']
}
```

---

## Constants & Configuration

All wardrobe-domain constants live in `src/constants/wardrobe.ts`.

**Categories** (5): `Tops`, `Bottoms`, `Dresses`, `Jumpsuits`, `Outerwear`

**Sub-categories per category:**
- Tops: T-Shirt, Blouse, Sweater, Tank Top, Hoodie, Cardigan, Shirt
- Bottoms: Jeans, Trousers, Skirt, Shorts, Leggings, Joggers
- Dresses: Maxi, Mini, Midi, Bodycon, A-Line, Wrap
- Jumpsuits: Overalls, Romper, Jumpsuit, Playsuit
- Outerwear: Jacket, Coat, Blazer, Vest, Parka, Trench

**Colours** (16): Black, White, Gray, Beige, Brown, Pink, Red, Orange, Yellow, Green, Blue, Navy, Purple, Lavender, Teal, Cream — detected via HSV-aware matching with hue/saturation/value rules (frontend displays 14; backend can detect all 16)

**Occasions** (7): Casual, Work, Formal, Party, Sports, Travel, Festive — used consistently across detection, item tagging, and recommendation filters

**Style Archetypes** (6): Casual, Formal, Minimalist, Streetwear, Romantic, Sporty

**Colour Palettes** (6): Neutrals, Pastels, Jewel Tones, Earth Tones, Monochrome, Bright & Bold

---

## Getting Started

### Prerequisites

- Node.js 18+
- Expo CLI (`npm install -g expo`)
- Android device or emulator (tested on Android), or iOS simulator
- Python 3.10+ for the backend server
- The Python backend server running on the same local network

### Install frontend dependencies

```bash
npm install
```

### Install backend dependencies

```bash
cd backend
pip install -r requirements.txt
```

Key Python dependencies:
- `fastapi` + `uvicorn` — HTTP server
- `httpx` — async HTTP client used to call OpenRouter (Nemotron) API
- `transformers` + `torch` — CLIP ViT-B/32 for zero-shot classification, person detection, and occasion inference (fallback when Nemotron is unavailable)
- `rembg` + `pymatting` + `scipy` — dual-model background removal (u2net default + ISNet-general-use fallback for low-contrast garments); alpha matting for light garments, binary mask with hole-filling for dark/patterned garments; rejects images where both models fail
- `pillow-heif` — optional; enables HEIC/HEIF image decoding (iPhone photos); gracefully skipped if not installed
- `Pillow` + `numpy` — image processing, colour extraction
- `onnxruntime` — ONNX inference for rembg
- `supabase` — database access

### Configure

1. **Supabase** — the project URL and anon key are already set in `src/services/supabase.ts`. To use your own project, replace `SUPABASE_URL` and `SUPABASE_ANON_KEY`.

2. **Backend URL** — open `src/services/env.ts` and set `API_URL` to your backend address. This is the **only file you need to edit** when switching between networks — `api.ts` reads from it automatically.

   ```typescript
   // src/services/env.ts

   const ENV = {
     // ── Same Wi-Fi network (phone + computer on the same router) ──
     API_URL: 'http://192.168.x.x:8000',   // replace with your machine's local IP

     // ── Different network / sharing with others ──
     // API_URL: 'https://<your-subdomain>.ngrok-free.app',
   };

   export default ENV;
   ```

   **Finding your local IP:**
   ```
   Windows:  ipconfig              → look for "IPv4 Address" under your Wi-Fi adapter
   macOS:    ipconfig getifaddr en0
   Linux:    hostname -I
   ```
   Your IP typically looks like `192.168.x.x` or `10.0.0.x`. It changes when you join a different network, so update `env.ts` whenever you switch Wi-Fi.

   **Using ngrok (different networks or remote testing):**

   ngrok tunnels your local backend to a public HTTPS URL, so the app can reach it from any network — useful when your phone is on mobile data, or you're sharing the app with others.

   ```bash
   # 1. Install ngrok from https://ngrok.com/download (or via npm)
   npm install -g ngrok

   # 2. Start your backend first
   cd backend
   uvicorn main:app --host 0.0.0.0 --port 8000 --reload

   # 3. In a separate terminal, expose port 8000
   ngrok http 8000
   ```

   ngrok prints a forwarding URL like `https://xxxx-xx-xx-xx-xx.ngrok-free.app`. Copy that URL and paste it into `env.ts`:

   ```typescript
   const ENV = {
     // API_URL: 'http://192.168.x.x:8000',   // comment out local IP
     API_URL: 'https://xxxx-xx-xx-xx-xx.ngrok-free.app',
   };
   ```

   > **Note:** Free ngrok URLs change every time you restart ngrok. Update `env.ts` with the new URL each session. The app already sends `ngrok-skip-browser-warning: 1` in all requests so ngrok's browser interstitial page never interferes.

3. **Backend environment** — copy `backend/.env.example` to `backend/.env` and fill in:
   ```
   SUPABASE_URL=https://<your-project>.supabase.co
   SUPABASE_KEY=<your-service-role-key>
   OPENROUTER_API_KEY=<your-openrouter-key>   # optional but recommended — get a free key at openrouter.ai
   ```
   If `OPENROUTER_API_KEY` is not set, the backend falls back to local CLIP classification automatically. The primary model used is NVIDIA Nemotron Nano 12B V2 VL (free tier on OpenRouter).

4. **Database schema** — run `backend/schema.sql` in the Supabase SQL editor to create all required tables (`wardrobe_items`, `saved_outfits`, `favourite_outfits`, `calendar_events`, `user_preferences`). The schema allows multiple calendar events per date (no unique constraint on userId+date); the 2-per-day limit is enforced at the API layer.

5. **Google OAuth & Password Recovery** — in your Supabase project under **Authentication → URL Configuration → Redirect URLs**, add:
   - `exp://**` — for Expo Go (local development)
   - `dressify://**` — for production builds
   - `http://localhost:8081` — for web development (password recovery links redirect here)
   
   These are required for both Google OAuth and password recovery email redirects.

### Run the backend

Start the FastAPI server from the `backend/` folder. It must be running on the same local network as your phone.

```bash
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

The server starts at `http://0.0.0.0:8000`. Make sure `API_URL` in `src/services/env.ts` points to your machine's local IP (see the **Configure** section above for how to find it).

Verify it's reachable from your phone by opening `http://<your-ip>:8000/docs` in the phone's browser — you should see the FastAPI Swagger UI.

**Backend endpoints overview:**

| Router | Prefix | Key routes |
|---|---|---|
| `wardrobe.py` | `/wardrobe` | GET/POST/PUT/DELETE `/items` |
| `saved_outfits.py` | `/saved-outfits` | CRUD for saved outfits + `/favourites` CRUD |
| `calendar.py` | `/calendar` | POST `/schedule` (max 2 per day), GET `/calendar`, DELETE `/:id` |
| `scan.py` | `/scan` | POST `/analyze`, `/add-and-analyze`, `/remove-bg`, `/remove-bg-from-url`, `/check-quality`, `/upload-and-analyze` |
| `main.py` | `/auth` | POST `/check-email` — verify if an email is registered (used by forgot password) |
| `preferences.py` | `/user` | GET/POST `/preferences`, GET `/profile-stats`, GET `/bootstrap` |

Interactive API docs available at `http://<your-ip>:8000/docs` while the server is running.

---

### Run the app

Make sure your phone and development machine are on the **same Wi-Fi network**.

```bash
# Recommended: start with cache cleared
npx expo start --clear
```

This opens the Expo Metro bundler in your terminal and displays a **QR code**.

**On your phone:**
1. Install the **Expo Go** app ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) / [iOS](https://apps.apple.com/app/expo-go/id982107779))
2. Open Expo Go → tap **Scan QR code**
3. Scan the QR code shown in the terminal
4. The app loads directly on your device over the local network

**Alternative launch commands:**

```bash
# Open on a connected Android device / emulator
npx expo start --android

# Open on iOS simulator (macOS only)
npx expo start --ios

# If you hit module errors, clear cache first
npm run start:clean
```

> **Tip:** If the app cannot connect to the backend, check that:
> - Your phone and computer are on the same Wi-Fi network
> - `API_URL` in `src/services/env.ts` matches your machine's current local IP
> - No firewall is blocking port 8000 on your machine
> - If you're on a different network or mobile data, use ngrok instead (see **Configure** above)

---

### EAS Build (Cloud Builds)

The project is configured with [EAS Build](https://docs.expo.dev/build/introduction/) for building standalone APKs and app bundles in the cloud — no local Android SDK or Xcode required.

**Build profiles** (defined in `eas.json`):

| Profile | Purpose | Distribution |
|---|---|---|
| `development` | Dev client build with debugging tools | Internal (direct install) |
| `preview` | Testable APK/IPA without dev tools | Internal (direct install) |
| `production` | Store-ready build with auto-incrementing version | Play Store / App Store |

**Build locally via CLI:**

```bash
# Install EAS CLI
npm install -g eas-cli

# Log in to your Expo account
eas login

# Build a preview APK for Android
eas build --platform android --profile preview

# Build for production
eas build --platform android --profile production
```

**Build from GitHub (no local machine needed):**

1. Push your code to GitHub
2. Go to [expo.dev](https://expo.dev) → your project → **Project Settings** → **GitHub**
3. Install the Expo GitHub App and link your repository
4. Once linked, you can trigger builds from the Expo dashboard
5. Optionally enable **auto-builds** to trigger on every push to a branch (e.g. `main`)

> **Note:** For cloud builds, the backend must be accessible from the internet. Set an ngrok URL in `src/services/env.ts` before building — `http://192.168.x.x` addresses are unreachable from a device not on your local network.

---

### Folder-level config

| File | Purpose |
|---|---|
| `metro.config.js` | Sets `unstable_enablePackageExports: false` to force CommonJS builds of `@supabase` packages and avoid "Cannot call a class as a function" errors on Android |
| `app.json` | Expo app config — bundle ID, scheme (`dressify://`), permissions, icon paths |
| `eas.json` | EAS Build profiles — `development` (dev client), `preview` (internal APK), `production` (store build with auto-increment) |
| `src/services/env.ts` | Backend URL toggle — switch between local IP and ngrok without editing `api.ts` |
| `backend/schema.sql` | Run once in Supabase SQL editor to create all tables; includes migration statements safe to re-run |

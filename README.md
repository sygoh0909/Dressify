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

---

## Overview

Dressify lets users digitise their wardrobe by photographing clothing items, then uses AI (via a Python backend) to automatically detect the category, name, and colours of each piece. Users can mix and match items on a virtual canvas, get swipeable outfit recommendations personalised by occasion and colour, save outfits to a calendar, and track favourites — all synced to the cloud via Supabase.

---

## Features

| Feature | Description |
|---|---|
| **Wardrobe management** | Add, edit, delete clothing items with photo, category, colours, occasions, and notes |
| **AI item analysis** | Upload a photo and the backend auto-detects name, category, sub-category, and colours |
| **Background removal** | Item photos are processed to remove backgrounds for a clean, consistent look |
| **Person detection** | Rejects photos containing people and shows a friendly prompt to retake with clothing only |
| **Batch upload** | Select up to 20 photos at once; each is analysed in parallel and reviewed before saving |
| **Mix & Match canvas** | Drag clothing items onto a freeform canvas to compose outfits |
| **Outfit recommendations** | Swipe-style cards built from your real wardrobe items, filtered by occasion and colour preference |
| **Occasion-aware filtering** | Hard garment-type rules ensure Formal never shows shorts or T-shirts, Date Night excludes casual/sporty items, Workout only shows activewear |
| **Colour preference filter** | Pick a colour swatch before generating recommendations; if no matching items exist, similar colours in your wardrobe are suggested |
| **Outfit calendar** | Assign saved or favourite outfits to specific dates; plans persist to Supabase and reload on app restart |
| **Favourites** | Heart outfits from the recommendations screen; they persist to Supabase |
| **Profile** | Display name, wardrobe stats (item count, saved outfits, favourites), editable name/email/password, profile photo from camera roll synced to Supabase user metadata |
| **Help & Support** | In-app FAQ accordion with 6 common questions, plus a feedback form with category selection (General / Bug Report / Feature Request) |
| **Authentication** | Email/password sign-up & login, Google OAuth, email confirmation flow |
| **Onboarding** | First-login style preferences screen (style type + colour palette, 2 steps) |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | React Native 0.81 via Expo SDK 54 |
| **Language** | TypeScript |
| **Navigation** | Custom stack router in `App.tsx` (no React Navigation) |
| **Auth** | Supabase Auth — email/password + Google OAuth via `expo-auth-session` |
| **Database** | Supabase (Postgres) — wardrobe items, saved outfits, favourites, calendar events, user preferences |
| **Storage** | Supabase Storage bucket `wardrobe-images` for clothing photos |
| **Local persistence** | `@react-native-async-storage/async-storage` for session flags |
| **AI / backend** | Python FastAPI server at `API_BASE_URL` (runs locally on the same network) |
| **Image picking** | `expo-image-picker` — camera and gallery, single and multi-select |
| **Fonts** | Plus Jakarta Sans (400, 500, 600, 700) via `@expo-google-fonts` |
| **Icons** | `lucide-react-native` |
| **Gradients** | `expo-linear-gradient` |

---

## Project Structure

```
dressify-app/
├── App.tsx                          # Root component — auth state, page router, shared state
├── index.ts                         # Entry point (registerRootComponent)
├── metro.config.js                  # Metro config — disables ESM for @supabase packages
├── app.json                         # Expo config — bundle ID, scheme, permissions, icons
├── assets/
│   ├── icon.png                     # App icon — shirt silhouette on pink-blue gradient card
│   ├── adaptive-icon.png            # Android adaptive icon
│   ├── splash-icon.png              # Splash screen image
│   └── favicon.png                  # Web favicon
│
├── backend/
│   ├── main.py                      # FastAPI app entry point
│   ├── db.py                        # Supabase database layer (wardrobe, outfits, calendar, etc.)
│   ├── schema.sql                   # SQL to create all tables in Supabase
│   └── routers/
│       ├── wardrobe.py              # /wardrobe/items CRUD
│       ├── saved_outfits.py         # /saved-outfits and /saved-outfits/favourites
│       ├── calendar.py              # /calendar/schedule, GET /calendar, DELETE /calendar/:id
│       ├── scan.py                  # /scan/analyze, /scan/remove-bg-from-url, /scan/add-and-analyze
│       ├── user.py                  # /user/profile-stats, /user/preferences
│       └── tryon.py                 # /tryon/mix-and-match, /tryon/recommend
│
└── src/
    ├── components/
    │   ├── WelcomeScreen.tsx         # Landing page — login, sign-up, Google auth modals
    │   ├── StylePreferencesScreen.tsx # First-login onboarding — style type + colour palette
    │   ├── HomePage.tsx              # Main feed — wardrobe grid, item detail, add item button
    │   ├── ScanPage.tsx              # Camera / gallery entry point for adding new items
    │   ├── AddItemsPage.tsx          # Single item add/edit + batch review screen
    │   ├── WardrobePage.tsx          # Mix & Match canvas with draggable outfit builder
    │   ├── OutfitRecommendationsSwipe.tsx  # Swipeable outfit suggestion cards with filters
    │   ├── CalendarPage.tsx          # Monthly calendar for scheduling outfits (DB-persisted)
    │   ├── ProfilePage.tsx           # User profile, stats, saved/favourite outfits, photo editing
    │   ├── BottomNavigation.tsx      # Shared bottom tab bar (5 tabs)
    │   └── figma/
    │       └── ImageWithFallback.tsx # Image component with error fallback
    │
    ├── context/
    │   └── AuthContext.tsx           # React context wrapping Supabase auth
    │
    ├── services/
    │   ├── supabase.ts               # Supabase client (URL, anon key, AsyncStorage session)
    │   ├── api.ts                    # All HTTP calls to the Python backend + Supabase storage
    │   └── storage.ts                # AsyncStorage helpers for onboarding flags
    │
    └── constants/
        └── wardrobe.ts               # Categories, sub-categories, colours, occasions, sample data
```

---

## Screens

### WelcomeScreen
The entry screen shown to unauthenticated users. Contains the Dressify logo card (shirt icon on a pink-to-blue gradient), a **Log In** button, a **Sign Up** button, and a Google sign-in circle. Both email flows open modal sheets with form validation. After successful login or sign-up, the root router checks whether the user has seen the style preferences screen.

### StylePreferencesScreen
A two-step onboarding flow shown once per device after the first login.
- **Step 1** — Select one or more style archetypes (Casual, Formal, Bohemian, Minimalist, Streetwear, etc.)
- **Step 2** — Select preferred colour palettes (Neutrals, Pastels, Jewel Tones, Earth Tones, etc.)

Progress is tracked with a gradient progress bar. Completion is stored in AsyncStorage via `markStylePrefsSeen()` so it never shows again on that device.

### HomePage
The main screen after login. Shows a grid of all wardrobe items with search and category filtering. Tapping an item opens a detail sheet showing the image, category, colours, occasions, and options to edit or delete. A floating `+` button opens an action sheet with three add options:
- **Take Photo** — opens the camera
- **Upload from Gallery** — opens the gallery (multi-select enabled; 2+ photos go to batch mode)
- **Add Manually** — navigates to `AddItemsPage` with no image

### ScanPage
A dedicated screen for adding new clothing items. Offers three buttons:
- **Take Photo** — camera, single item
- **Upload from Gallery** — single item with cropping
- **Batch Upload** — multi-select up to 20 photos

All paths route to `AddItemsPage` with either `imageUri` (single) or `batchImageUris` (multiple).

### AddItemsPage
Handles both adding and editing a single item, and the batch review flow.

**Single mode** — displays the selected photo and immediately:
1. Calls the backend `/scan/add-and-analyze` to detect category, name, and colours (shows "Analysing…" banner)
2. Simultaneously calls `/scan/remove-bg-from-url` to remove the background; the save button shows "Processing image…" while this runs

If the backend detects a person in the photo, a specific friendly message is shown with a **Retake** button prompting the user to photograph clothing only.

The user can manually fill in or correct any field. Save uploads the bg-removed image to Supabase Storage and writes the item to the database.

**Batch mode** (`BatchReviewScreen`) — shows a scrollable list of cards, one per photo. All images are analysed in parallel on mount. Each card shows a thumbnail, detected name/category (editable), and can be expanded to adjust sub-category, colours, and more. Items can be skipped. "Save All" saves each ready item sequentially with progress feedback.

**Edit mode** — pre-fills all fields from the existing item. A trash icon in the header triggers a delete confirmation.

### WardrobePage (Mix & Match)
A drag-and-drop outfit canvas. The top half is a dashed-border canvas where clothing items appear with backgrounds removed. The bottom half is a scrollable grid of wardrobe items filtered by category tab.

- Tapping an item adds it to the canvas in a pre-defined slot position (top, bottom, shoes, bag, etc.)
- Items on the canvas are freely draggable
- Background-removed URIs are cached in `App.tsx` so navigating away and back does not re-fetch
- Smart suggestion pills appear below the canvas (e.g. "Add shoes" after placing a top)
- The Save button opens a modal to name and save the outfit to Supabase
- The Schedule button routes to `CalendarPage` with the current outfit pre-filled

### OutfitRecommendationsSwipe
A Tinder-style outfit recommendation screen. Outfits are built client-side by shuffling and combining real wardrobe items into complete looks.

**Filter phase** — choose an occasion and/or colour preference before generating:
- **Occasion filter** (Casual, Formal, Party, Date Night, Workout) — applies garment-type exclusion rules regardless of user-applied item tags:
  - Formal: excludes Shorts, T-Shirt, Tank Top, Hoodie, Joggers, Leggings
  - Date Night: excludes Shorts, Joggers, Leggings, Hoodie, T-Shirt, Tank Top
  - Party: excludes Joggers, Leggings, Hoodie
  - Workout: whitelist only — T-Shirt, Tank Top, Hoodie, Shorts, Leggings, Joggers, Sneakers
- **Colour preference** — swatch picker for 14 colours; if fewer than 2 matching items exist, generation is blocked and similar colours found in the wardrobe are suggested as chips to tap

**Swiping phase** — swipe right or tap the heart to love an outfit (saves to favourites); swipe left or tap X to skip. Up to 5 outfits are generated per session.

**Finished phase** — summary of liked outfits with calendar scheduling shortcut. Two action buttons:
- **Get New Suggestions** — regenerates with the same filters
- **Change Filters** — returns to the filter phase to pick different occasion/colour

### CalendarPage
A monthly calendar view for planning outfits. Tapping a date highlights it and shows a detail panel below. The **Plan Outfit** button opens a modal to pick from saved outfits (Mix & Match saves) or favourites (liked recommendations). Planned dates show a small colour dot.

Calendar plans are persisted to Supabase (`calendar_events` table) and reloaded on app restart — plans survive closing and reopening the app. An "Upcoming Outfits" list shows the next 5 planned dates. Outfits routed in from other screens (e.g. from recommendations) are automatically scheduled to the date chosen in the date picker.

### ProfilePage
Shows the user's avatar, display name, and email. The avatar is tappable — picking a new photo from the camera roll updates it locally and saves it to Supabase user metadata so it persists across sessions.

Three stat cards show wardrobe item count, saved outfit count, and favourite count. Counts load once silently in the background on first open; subsequent visits update the numbers without showing a loading spinner. Tapping Outfits or Favourites opens a list modal with delete and detail-view options.

Settings sections for notifications (toggle), edit profile (display name, email, password), privacy, and help. A **Log Out** button at the bottom triggers a confirmation alert.

Tapping **Help & Support** opens a bottom sheet with:
- An expandable FAQ accordion covering 6 common topics (adding items, outfit recommendations, deleting items, saving outfits, style preferences, privacy)
- A **Send Feedback** form reachable via a "Still need help?" card at the bottom of the FAQ; supports three categories (General, Bug Report, Feature Request) and shows a confirmation screen after submission

---

## Services & API

### `src/services/api.ts`

All communication with the Python backend and Supabase.

**Backend base URL**: configured as `API_BASE_URL` (default `http://192.168.68.114:8000`). Change this to match the machine running the Python server.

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
| `getProfileStats` | GET | `/user/profile-stats` | Wardrobe count, outfit count, favourite count |
| `analyzeClothingImage` | POST | `/scan/analyze` | Analyse an image URL or base64 for clothing metadata |
| `removeBgFromUrl` | POST | `/scan/remove-bg-from-url` | Remove background from a public image URL; returns base64 |
| `saveUserPreferences` | POST | `/user/preferences` | Save style + colour preferences from onboarding |
| `scheduleOutfit` | POST | `/calendar/schedule` | Save a calendar outfit plan to Supabase |
| `getCalendarEvents` | GET | `/calendar` | Fetch all calendar plans for the user |
| `deleteCalendarEvent` | DELETE | `/calendar/:id` | Remove a calendar plan |
| `uploadClothingImage` | — | Supabase Storage | Reads a local file URI, encodes to base64, uploads to `wardrobe-images` bucket |
| `uploadCompositeImage` | — | Supabase Storage | Uploads a base64 composite image to `wardrobe-images/outfits/` |
| `mixAndMatch` | POST | `/tryon/mix-and-match` | Virtual try-on with a body photo and item IDs |
| `recommendTryOn` | POST | `/tryon/recommend` | AI outfit recommendations with try-on composites |

All requests include `x-user-id` and `Authorization: Bearer <token>` headers derived from the active Supabase session.

### `src/services/supabase.ts`

Initialises the Supabase JS client with:
- Project URL and anon key
- `AsyncStorage` as the session storage driver (keeps users logged in across app restarts)
- `autoRefreshToken: true`, `persistSession: true`

### `src/services/storage.ts`

AsyncStorage helpers for lightweight device-local flags:

| Function | Key | Purpose |
|---|---|---|
| `hasSeenStylePrefs` / `markStylePrefsSeen` | `dressify_has_seen_style_prefs` | Whether to show onboarding |
| `getBodyPhoto` / `saveBodyPhoto` / `clearBodyPhoto` | `dressify_body_photo_uri` | Cached body photo for try-on |
| `hasOnboarded` / `markOnboarded` | `dressify_has_onboarded` | General onboarding completion |
| `clearAllAppData` | all keys | Full reset (e.g. factory reset) |

---

## Authentication

Authentication is handled in `src/context/AuthContext.tsx` and exposed via the `useAuth()` hook.

**Supported methods:**
- **Email + password** — `signUp(email, password, name)` creates a Supabase user with email confirmation. `signIn(email, password)` logs in directly.
- **Google OAuth** — `signInWithGoogle()` uses `expo-auth-session` to generate a redirect URI compatible with both Expo Go (`exp://...`) and production builds (`dressify://`). Opens a browser session via `expo-web-browser`, then extracts `access_token` and `refresh_token` from the redirect URL fragment and calls `supabase.auth.setSession()`.
- **Email confirmation deep links** — `App.tsx` listens for incoming URLs via `expo-linking`. When the URL contains `access_token` + `refresh_token` (e.g. from clicking an email confirmation link), the session is set and the user is routed to the app.

**Session lifecycle in `App.tsx`:**
1. On mount, `AuthContext` resolves the persisted session from AsyncStorage
2. `loading` becomes `false` — the bootstrap effect runs
3. If a user is logged in and has seen style prefs → navigate to `home`
4. If a user is logged in but hasn't seen prefs → show `StylePreferencesScreen`
5. If no user → stay on `welcome`
6. A separate effect watches `user` changes to handle login/logout transitions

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
  seasons?: string[]
  occasions?: string[]     // array from OCCASIONS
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
  outfitType: string        // 'saved' | 'favourite'
  itemIds?: string[]        // IDs of items in the outfit
  notes?: string
  createdAt?: string
}
```

---

## Constants & Configuration

All wardrobe-domain constants live in `src/constants/wardrobe.ts`.

**Categories** (7): `Tops`, `Bottoms`, `Dresses`, `Outerwear`, `Shoes`, `Accessories`, `Bags`

**Sub-categories per category:**
- Tops: T-Shirt, Blouse, Sweater, Tank Top, Shirt, Hoodie, Cardigan
- Bottoms: Jeans, Trousers, Skirt, Shorts, Leggings, Joggers
- Dresses: Maxi, Mini, Midi, Cocktail, Evening, Casual
- Outerwear: Jacket, Coat, Blazer, Vest, Parka, Trench
- Shoes: Sneakers, Heels, Flats, Boots, Sandals, Loafers
- Accessories: Jewelry, Scarf, Hat, Belt, Sunglasses, Watch
- Bags: Handbag, Backpack, Tote, Clutch, Crossbody, Shoulder Bag

**Colours** (14): Black, White, Gray, Beige, Brown, Pink, Red, Orange, Yellow, Green, Blue, Navy, Purple, Lavender

**Occasions** (12): Work/Office, Casual, Date Night, Party, Formal, Workout, Beach/Pool, Travel, Weekend, Brunch, Evening Out, Outdoor

**Outfit Occasions** (5, used in recommendations filter): Casual, Formal, Party, Date Night, Workout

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

### Configure

1. **Supabase** — the project URL and anon key are already set in `src/services/supabase.ts`. To use your own project, replace `SUPABASE_URL` and `SUPABASE_ANON_KEY`.

2. **Backend URL** — open `src/services/api.ts` and update `API_BASE_URL` to the IP address of the machine running the Python server:
   ```typescript
   export const API_BASE_URL = 'http://<your-local-ip>:8000';
   ```

3. **Backend environment** — copy `backend/.env.example` to `backend/.env` and fill in:
   ```
   SUPABASE_URL=https://<your-project>.supabase.co
   SUPABASE_KEY=<your-service-role-key>
   ```

4. **Database schema** — run `backend/schema.sql` in the Supabase SQL editor to create all required tables (`wardrobe_items`, `saved_outfits`, `favourite_outfits`, `calendar_events`, `user_preferences`).

5. **Google OAuth** — in your Supabase project, add the Expo redirect URI (`exp://<your-ip>:8081`) to the Google OAuth allowed redirect URLs.

### Run the backend

Start the FastAPI server from the `backend/` folder. It must be running on the same local network as your phone.

```bash
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

The server starts at `http://0.0.0.0:8000`. Find your machine's local IP address (e.g. `192.168.x.x`) and make sure `API_BASE_URL` in `src/services/api.ts` matches it:

```
Windows:  ipconfig         → look for "IPv4 Address"
macOS:    ipconfig getifaddr en0
Linux:    hostname -I
```

Verify it's reachable from your phone by opening `http://<your-ip>:8000/docs` in the phone's browser — you should see the FastAPI Swagger UI.

**Backend endpoints overview:**

| Router | Prefix | Key routes |
|---|---|---|
| `wardrobe.py` | `/wardrobe` | GET/POST/PUT/DELETE `/items` |
| `saved_outfits.py` | `/saved-outfits` | CRUD for saved outfits + `/favourites` |
| `calendar.py` | `/calendar` | POST `/schedule`, GET `/calendar`, DELETE `/:id` |
| `scan.py` | `/scan` | POST `/analyze`, `/remove-bg-from-url`, `/add-and-analyze` |
| `user.py` | `/user` | GET `/profile-stats`, POST `/preferences` |
| `tryon.py` | `/tryon` | POST `/mix-and-match`, `/recommend` |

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

> **Note:** If the app cannot connect to the backend, check that:
> - Your phone and computer are on the same Wi-Fi network
> - `API_BASE_URL` in `src/services/api.ts` matches your machine's current local IP
> - No firewall is blocking port 8000 on your machine

### Folder-level config

| File | Purpose |
|---|---|
| `metro.config.js` | Sets `unstable_enablePackageExports: false` to force CommonJS builds of `@supabase` packages and avoid "Cannot call a class as a function" errors on Android |
| `app.json` | Expo app config — bundle ID, scheme (`dressify://`), permissions, icon paths |
| `backend/schema.sql` | Run once in Supabase SQL editor to create all tables; includes migration statements safe to re-run |

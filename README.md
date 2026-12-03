# Dressify

**Your wardrobe, digitised.** Dressify is a mobile app that turns photos of your clothes into a smart digital closet, then helps you mix outfits, get personalised recommendations, and plan what to wear on a calendar.

Built with **React Native (Expo)**, a **Python FastAPI** backend with AI image analysis, and **Supabase** for auth, database, and storage.

---

## Table of Contents

1. [What It Does](#what-it-does)
2. [How It Works](#how-it-works)
3. [Tech Stack & Libraries](#tech-stack--libraries)
4. [Project Structure](#project-structure)
5. [Getting Started](#getting-started)
6. [Screens](#screens)
7. [Backend API Reference](#backend-api-reference)
8. [Authentication](#authentication)
9. [Data Model](#data-model)
10. [Wardrobe Constants](#wardrobe-constants)
11. [Building a Standalone App (EAS)](#building-a-standalone-app-eas)
12. [Troubleshooting](#troubleshooting)

---

## What It Does

| Feature | In short |
|---|---|
| **AI wardrobe scanning** | Snap or upload a photo (up to 20 at once). The app detects category, sub-category, colours, pattern, and occasion automatically. |
| **Background removal** | Clothing photos are cut out to clean transparent PNGs. |
| **Mix & Match canvas** | Drag items onto a canvas to build and save your own outfits. |
| **Swipe recommendations** | Tinder-style outfit suggestions based on occasion, style, and colour palette. Swipe right to favourite. |
| **Outfit calendar** | Plan up to 2 outfits per day, with optional daily reminder notifications. |
| **Profile & preferences** | Avatar, stats, style/colour preferences, notification settings, help & FAQ. |
| **Accounts** | Email/password and Google sign-in, forgot-password flow, email confirmation. |

<details>
<summary><b>More details on smart features</b></summary>

- **Image quality checks** – rejects blurry, too dark/bright, or low-resolution photos with clear feedback.
- **Smart rejection** – detects people, mirror selfies, non-clothing objects, multiple garments in one photo, and cut-off or too-distant items, then asks the user to retake.
- **HEIC/HEIF support** – iPhone photos are decoded on the backend.
- **Photo rotation** – rotate sideways gallery photos before saving.
- **Colour extraction** – K-means clustering (k=6) on garment pixels, mapped to 16 named colours; only colours covering 20%+ of the garment are reported.
- **Pattern detection** – Solid, Striped, Floral, Graphic, or Patterned.
- **Style inference** – auto-tags Casual, Formal, Minimalist, Streetwear, Romantic, or Sporty.
- **Occasion-aware rules** – e.g. Formal excludes shorts and T-shirts; Workout allows activewear only.
- **Learning from discards** – outfits you swipe away are gently ranked lower next time (−5 per discard, capped at −20).
- **Cascading delete** – deleting an item also removes related outfits, favourites, and calendar events (with confirmation).
- **Fast startup** – one `/user/bootstrap` request loads items, outfits, and favourites; the wardrobe is cached locally for instant display.
- **Cross-platform alerts** – a `crossAlert` helper works on both native and web.

</details>

---

## How It Works

```
┌──────────────────┐        ┌────────────────────────┐        ┌──────────────────┐
│   Mobile App     │  HTTP  │   FastAPI Backend      │        │    Supabase      │
│ React Native     │ ─────▶ │  • AI image analysis   │ ─────▶ │ • Auth           │
│ (Expo / TS)      │        │  • Background removal  │        │ • Postgres DB    │
│                  │ ◀───── │  • Outfit scoring      │ ◀───── │ • Image storage  │
└──────────────────┘        └────────────────────────┘        └──────────────────┘
         │                              │
         └──── Supabase Auth + Storage ─┘            Optional: OpenRouter (Nemotron VL)
```

### Image analysis pipeline

When you add a clothing photo, the backend runs these steps in order:

1. **Quality check** – blur, brightness, resolution.
2. **Content check** (CLIP) – rejects people and non-clothing objects.
3. **Background removal** (rembg) – `u2net` first; if sleeves or edges are lost, retries with `ISNet-general-use`. Rejects the image if both fail.
4. **Multi-item & visibility checks** – detects several garments in one photo, cropping, or poor coverage.
5. **Classification** – primary: **NVIDIA Nemotron Nano 12B V2 VL** (via OpenRouter). Fallback: local **CLIP ViT-B/32** zero-shot. Shape-based post-correction fixes common mix-ups (dress vs. skirt, romper vs. skirt, etc.).
6. **Occasion, colour, and pattern detection.**

> If no `OPENROUTER_API_KEY` is set (or the API is rate-limited or times out), the backend automatically falls back to local CLIP, so the app still works.

---

## Tech Stack & Libraries

### Frontend (React Native + Expo)

| Purpose | Library |
|---|---|
| Framework | `expo` ~54, `react-native` 0.81.5, `react` 19.1 |
| Language | TypeScript ~5.9 |
| Navigation | Custom stack router in `App.tsx` (no React Navigation) |
| Backend / Auth / Storage client | `@supabase/supabase-js` |
| OAuth & deep links | `expo-auth-session`, `expo-web-browser`, `expo-linking` |
| Local storage | `@react-native-async-storage/async-storage` |
| Camera & gallery | `expo-image-picker`, `expo-camera` |
| Image display (cached) | `expo-image` |
| Image rotation | `expo-image-manipulator` |
| File access | `expo-file-system` |
| Notifications (local) | `expo-notifications` |
| UI polish | `expo-linear-gradient`, `lucide-react-native` (icons), `react-native-svg`, `react-native-safe-area-context` |
| Fonts | `@expo-google-fonts/plus-jakarta-sans` (400/500/600/700), `expo-font`, `expo-splash-screen` |
| Web support | `react-native-web`, `react-dom` |
| Misc | `jpeg-js`, `expo-status-bar` |

> `src/components/ui/` holds a set of reusable UI components (buttons, dialogs, tabs, etc.).

### Backend (Python)

| Purpose | Library |
|---|---|
| Web server | `fastapi`, `uvicorn[standard]`, `python-multipart` |
| Database client | `supabase`, `python-dotenv` |
| External API calls | `httpx` (OpenRouter / Nemotron) |
| Zero-shot AI classification | `transformers`, `torch` (CLIP ViT-B/32) |
| Background removal | `rembg`, `onnxruntime`, `pymatting` |
| Image processing | `Pillow`, `pillow-heif` (HEIC/HEIF), `numpy`, `scipy` |

### Services

| Service | Used for |
|---|---|
| **Supabase** | Auth, Postgres database, `wardrobe-images` storage bucket |
| **OpenRouter** *(optional)* | Access to the Nemotron vision model (free tier available) |
| **ngrok** *(optional)* | Exposing your local backend to other networks |
| **EAS Build** *(optional)* | Cloud builds of standalone APK/IPA |

---

## Project Structure

```
dressify-app/
├── App.tsx                 # Root: auth state, page router, shared state, caching
├── index.ts                # Entry point
├── app.json                # Expo config (bundle ID, scheme, permissions, icons)
├── metro.config.js         # Metro config (CommonJS builds for @supabase packages)
├── package.json
├── assets/                 # App icon, adaptive icon, splash, favicon
│
├── src/
│   ├── components/         # Screens + shared UI
│   │   ├── WelcomeScreen.tsx               # Login / sign-up / Google
│   │   ├── ResetPasswordScreen.tsx         # Set new password after recovery link
│   │   ├── StylePreferencesScreen.tsx      # 2-step onboarding
│   │   ├── HomePage.tsx                    # Wardrobe grid, item details, add/delete
│   │   ├── AddItemsPage.tsx                # Single add/edit + batch review
│   │   ├── WardrobePage.tsx                # Mix & Match canvas
│   │   ├── OutfitRecommendationsSwipe.tsx  # Swipeable recommendations
│   │   ├── CalendarPage.tsx                # Outfit planner
│   │   ├── ProfilePage.tsx                 # Profile, stats, preferences, help
│   │   ├── BottomNavigation.tsx            # Tab bar
│   │   ├── figma/ImageWithFallback.tsx
│   │   └── ui/                             # Reusable UI components
│   ├── context/AuthContext.tsx             # Supabase auth wrapped in useAuth()
│   ├── services/
│   │   ├── api.ts            # All backend + Supabase Storage calls
│   │   ├── env.ts            #  Backend URL (the one file to edit per network)
│   │   ├── supabase.ts       # Supabase client
│   │   ├── storage.ts        # AsyncStorage helpers (flags, cache, discard history)
│   │   ├── notifications.ts  # Local reminders
│   │   ├── alert.ts          # Cross-platform alerts
│   │   └── rotateImage.ts    # Image rotation (keeps PNG transparency)
│   └── constants/wardrobe.ts # Categories, colours, occasions, etc.
│
└── backend/
    ├── main.py               # FastAPI app, /health, /auth/check-email
    ├── auth.py               # JWT / x-user-id auth dependency
    ├── db.py                 # Supabase data layer
    ├── schema.sql            # Database tables
    ├── requirements.txt
    ├── .env                  # Backend secrets (never commit)
    └── routers/
        ├── wardrobe.py       # Wardrobe CRUD
        ├── saved_outfits.py  # Saved outfits + favourites
        ├── calendar.py       # Calendar plans
        ├── scan.py           # AI analysis, quality check, background removal
        ├── preferences.py    # Preferences, stats, bootstrap
        └── outfits.py        # Server-side outfit recommendations
```

---

## Getting Started

### Prerequisites

- **Node.js 18+** and npm
- **Python 3.10+**
- A **Supabase** project (free tier is fine)
- A phone with **Expo Go** ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) / [iOS](https://apps.apple.com/app/expo-go/id982107779)), or an Android emulator / iOS simulator
- *(Optional)* a free [OpenRouter](https://openrouter.ai) API key for better classification

### 1. Install dependencies

```bash
# Frontend (from project root)
npm install

# Backend
cd backend
pip install -r requirements.txt
```

> The first backend run downloads the CLIP and rembg models, so it may take a few minutes.

### 2. Set up Supabase

1. In the Supabase SQL editor, run **`backend/schema.sql`** to create the tables: `wardrobe_items`, `saved_outfits`, `favourite_outfits`, `calendar_events`, `user_preferences`.
2. Create a public storage bucket named **`wardrobe-images`**.
3. Go to **Authentication → URL Configuration → Redirect URLs** and add:
   - `exp://**` – Expo Go (development)
   - `dressify://**` – production builds
   - `http://localhost:8081` – web development

   These are required for Google sign-in and password-recovery emails.

### 3. Configure environment

**Backend** – create `backend/.env`:

```env
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_KEY=<your-service-role-key>
OPENROUTER_API_KEY=<your-openrouter-key>   # optional
```

**Frontend** – in `src/services/supabase.ts`, replace `SUPABASE_URL` and `SUPABASE_ANON_KEY` with your project's values (anon key only, never the service-role key).

**Backend URL** – edit `API_URL` in `src/services/env.ts`:

```typescript
const ENV = {
  // Same Wi-Fi as your computer:
  API_URL: 'http://192.168.x.x:8000',

  // Different network (use ngrok):
  // API_URL: 'https://<your-subdomain>.ngrok-free.app',
};
```

<details>
<summary><b>How do I find my local IP?</b></summary>

```
Windows:  ipconfig               → "IPv4 Address" under your Wi-Fi adapter
macOS:    ipconfig getifaddr en0
Linux:    hostname -I
```
Your IP changes when you switch Wi-Fi, so update `env.ts` when it does.
</details>

<details>
<summary><b>How do I use ngrok?</b></summary>

```bash
npm install -g ngrok        # or download from ngrok.com
ngrok http 8000             # run while the backend is running
```
Paste the printed `https://…ngrok-free.app` URL into `env.ts`. Free URLs change on every restart. The app already sends the `ngrok-skip-browser-warning` header.
</details>

### 4. Run the backend

```bash
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Check it works by opening `http://<your-ip>:8000/docs` (interactive Swagger UI) from your phone's browser.

### 5. Run the app

```bash
npx expo start --clear
```

Scan the QR code with **Expo Go** (phone and computer must be on the same Wi-Fi).

| Command | Effect |
|---|---|
| `npm run android` | Open on Android device/emulator |
| `npm run ios` | Open on iOS simulator (macOS only) |
| `npm run web` | Run in the browser |
| `npm run start:clean` | Start with cache cleared |

---

## Screens

| Screen | What it does |
|---|---|
| **Welcome** | Log in, sign up (password: 8+ chars with letters and numbers), Google sign-in, forgot password. |
| **Reset Password** | Shown after clicking an email recovery link. Sets a new password, then signs out so you log in again. |
| **Style Preferences** | One-time onboarding: pick style types, then colour palettes. Has a **Skip for now** button. |
| **Home** | Wardrobe grid with search and category filter. Tap an item for details, edit, or delete. The `+` button offers **Take Photo** or **Upload from Gallery** (1 photo = single mode, 2–20 = batch mode). Edit mode supports bulk delete. |
| **Add / Edit Item** | Runs the AI pipeline, pre-fills the form, and lets you correct anything. Includes a rotate button and a **Retake** prompt for rejected photos. **Batch mode** reviews each photo as a card (2 analysed at a time) and has a **Save All** button. |
| **Mix & Match** | Top half: freeform drag-and-drop canvas. Bottom half: wardrobe grid by category. Smart suggestion pills (e.g. "Add shoes"). Save outfits or send them to the calendar. |
| **Recommendations** | Pick optional filters (occasion, style, colour palette), then swipe through up to 5 outfits. Right = favourite, left = discard. |
| **Calendar** | Monthly view. Plan up to 2 outfits per day (blue dot = Mix & Match, pink = Recommendation). Shows the next 5 upcoming outfits. Plans sync to Supabase. |
| **Profile** | Avatar, name, email, wardrobe/outfit/favourite counts, style preferences, reminder notifications (time picker), edit profile and password, Help & Support (FAQ + feedback form), log out. |

<details>
<summary><b>How recommendations are scored</b></summary>

| Factor | Effect |
|---|---|
| Colour harmony | Neutral pairing, complementary, or similar colours score higher |
| Formality match | Each sub-category has a 0–4 formality score; pieces should be close |
| Style affinity | Saved style preferences boost matching items (+25) |
| Palette preference | Items in preferred colour families get a boost (+20) |
| Discard history | −5 per previous discard of the same combo (max −20) |

**Occasion rules**

| Occasion | Rule |
|---|---|
| Formal | Excludes Shorts, T-Shirt, Tank Top, Hoodie, Joggers, Leggings |
| Date Night | Excludes Shorts, Joggers, Leggings, Hoodie, T-Shirt, Tank Top |
| Party | Excludes Joggers, Leggings, Hoodie |
| Workout | Only T-Shirt, Tank Top, Hoodie, Shorts, Leggings, Joggers, Sneakers |

Dresses are never paired with Vests.
</details>

---

## Backend API Reference

All requests include `Authorization: Bearer <token>` and `x-user-id` headers from the active Supabase session. Interactive docs are at `/docs`.

| Router | Prefix | Endpoints |
|---|---|---|
| `main.py` | – | `GET /health`, `POST /auth/check-email` |
| `wardrobe.py` | `/wardrobe` | `GET/POST /items`, `PUT/DELETE /items/:id` |
| `saved_outfits.py` | `/saved-outfits` | `GET/POST /`, `DELETE /:id`, `GET/POST /favourites`, `DELETE /favourites/:id` |
| `calendar.py` | `/calendar` | `POST /schedule` (max 2/day), `GET /`, `DELETE /:id` |
| `scan.py` | `/scan` | `POST /analyze`, `/add-and-analyze`, `/upload-and-analyze`, `/remove-bg`, `/remove-bg-from-url`, `/check-quality` |
| `preferences.py` | `/user` | `GET/POST /preferences`, `GET /profile-stats`, `GET /bootstrap` |
| `outfits.py` | `/outfits` | `POST /recommend` |

### Frontend helpers

- **`src/services/api.ts`** – every backend call, plus `uploadClothingImage` and `uploadCompositeImage` for Supabase Storage (handles `data:` URIs, web blobs, and native `file://` URIs).
- **`src/services/storage.ts`** – AsyncStorage keys:

  | Key | Purpose |
  |---|---|
  | `dressify_has_seen_style_prefs_<userId>` | Show onboarding or not |
  | `dressify_wardrobe_cache_<userId>` | Instant wardrobe display |
  | `dressify_outfit_discards_<userId>` | Discard history for scoring |

- **`src/services/notifications.ts`** – request permissions, schedule/cancel/reschedule local reminders (default 08:00), Android channel setup.

---

## Authentication

Handled by `src/context/AuthContext.tsx` and used through the `useAuth()` hook.

| Method | How it works |
|---|---|
| **Email + password** | `signUp` (with email confirmation) and `signIn` via Supabase. |
| **Google OAuth** | `expo-auth-session` + `expo-web-browser`; tokens are read from the redirect URL and passed to `supabase.auth.setSession()`. Works in Expo Go (`exp://`) and production (`dressify://`). |
| **Forgot password** | Backend checks the email is registered (`/auth/check-email`), then Supabase sends a reset link. |
| **Password recovery** | `App.tsx` detects `type=recovery` in the URL, holds the tokens without creating a session, and opens `ResetPasswordScreen`. |
| **Email confirmation** | Deep links with `type=signup` set the session and route into the app. |

**Startup flow:** restore session → handle recovery link if present → logged in & onboarded → **Home** · logged in & not onboarded → **Style Preferences** · logged out → **Welcome**. After login, data is loaded through `/user/bootstrap`.

---

## Data Model

```typescript
ClothingItem {
  id, userId?, name,
  category,               // Tops | Bottoms | Dresses | Jumpsuits | Outerwear
  subCategory?,
  image,                  // public URL in Supabase Storage
  colors?, occasions?, styles?, notes?, createdAt?
}

SavedOutfit {
  id, userId?, name,
  itemIds,                // IDs of ClothingItems
  occasion?, compositeImageUrl?, createdAt?
}

CalendarEvent {
  id, userId,
  date,                   // YYYY-MM-DD
  outfitName,
  outfitType,             // 'saved' (Mix & Match) | 'favorite' (Recommendation)
  itemIds?, notes?, createdAt?
}                         // max 2 per user per day (enforced by the API)

UserPreferences {
  styles: string[],       // e.g. ['casual', 'minimalist']
  colors: string[]        // e.g. ['neutrals', 'pastels']
}
```

---

## Wardrobe Constants

Defined in `src/constants/wardrobe.ts`.

| Group | Values |
|---|---|
| **Categories (5)** | Tops, Bottoms, Dresses, Jumpsuits, Outerwear |
| **Tops** | T-Shirt, Blouse, Sweater, Tank Top, Hoodie, Cardigan, Shirt |
| **Bottoms** | Jeans, Trousers, Skirt, Shorts, Leggings, Joggers |
| **Dresses** | Maxi, Mini, Midi, Bodycon, A-Line, Wrap |
| **Jumpsuits** | Overalls, Romper, Jumpsuit, Playsuit |
| **Outerwear** | Jacket, Coat, Blazer, Vest, Parka, Trench |
| **Colours (16)** | Black, White, Gray, Beige, Brown, Pink, Red, Orange, Yellow, Green, Blue, Navy, Purple, Lavender, Teal, Cream |
| **Occasions (7)** | Casual, Work, Formal, Party, Sports, Travel, Festive |
| **Styles (6)** | Casual, Formal, Minimalist, Streetwear, Romantic, Sporty |
| **Colour palettes (6)** | Neutrals, Pastels, Jewel Tones, Earth Tones, Monochrome, Bright & Bold |

---

## Building a Standalone App (EAS)

Use [EAS Build](https://docs.expo.dev/build/introduction/) to create an APK/IPA in the cloud (no local Android SDK or Xcode needed).

```bash
npm install -g eas-cli
eas login
eas build:configure                                # creates eas.json if you don't have one
eas build --platform android --profile preview     # testable APK
eas build --platform android --profile production  # store-ready build
```

Typical profiles: `development` (dev client), `preview` (internal APK), `production` (store build).

> **Note:** A built app can't reach `192.168.x.x` addresses. Set a public backend URL (e.g. ngrok or a hosted server) in `src/services/env.ts` **before** building.

Before publishing, also change the placeholder bundle ID / package name (`com.yourname.dressify`) in `app.json`.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| App can't reach the backend | Phone and computer on the same Wi-Fi? `API_URL` matches your current IP? Port 8000 open in your firewall? On mobile data, use ngrok. |
| Module errors in Expo | `npx expo start --clear` |
| "Cannot call a class as a function" on Android | Make sure `metro.config.js` is present (it forces CommonJS for `@supabase` packages). |
| Google login / password reset link doesn't return to the app | Add the redirect URLs listed in [Set up Supabase](#2-set-up-supabase). |
| Backend slow on first photo | AI models load on first use; later requests are faster. |
| HEIC photos fail | Make sure `pillow-heif` installed correctly (`pip install pillow-heif`). |
| Classification feels off | Set `OPENROUTER_API_KEY` to use Nemotron instead of the CLIP fallback. |

---

## Security Notes

- Never commit `backend/.env` or share your Supabase **service-role** key. The frontend should only ever contain the **anon** key.
- Rotate any keys that were shared or committed by accident.

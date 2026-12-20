# Bhagavad Gita

**A daily companion for reading the Gita — offline, multilingual, built for practice.**

Open a chapter. Save a verse. Return tomorrow. An Expo + React Native scripture app for calm, consistent study: cream-and-gold reading UI, topic explore, local reminders, share cards, and an Android home-screen widget.

### Main navigation

| Home | Explore | Saved | Settings (gear) |
|:----:|:-------:|:-----:|:--------:|
| ![Home](./docs/screenshots/01-home.jpg) | ![Explore](./docs/screenshots/02-explore.jpg) | ![Saved](./docs/screenshots/05-saved.jpg) | ![Settings](./docs/screenshots/06-settings.jpg) |

### Reading flow

| Chapter | Verse |
|:-------:|:-----:|
| ![Chapter](./docs/screenshots/03-chapter.jpg) | ![Verse](./docs/screenshots/04-verse.jpg) |

---

## Why this app

Most scripture apps are libraries or feeds. This one is a **practice loop**:

| You want to… | The app gives you… |
|--------------|--------------------|
| Show up every day | Daily verse, streak, reminders, home-screen widget |
| Read with clarity | Sloka, word meanings, meaning, commentary |
| Find guidance fast | Explore by life topics (anger, fear, peace, …) |
| Stay offline | Full corpus + progress on device — no account |

---

## Features

### Complete Gita, readable layouts
- All **18 chapters** with hero art, intros, and verse lists
- Combined verses kept as traditional ranges (e.g. `1-4-6`, `16-1-3`)
- Swipe previous/next, bookmark any verse, continue from last read

### Four scripture languages
Verse body (sloka · word meanings · meaning · commentary):

| | Language |
|--|----------|
| `te` | Telugu · తెలుగు |
| `en` | English |
| `hi` | Hindi · हिन्दी |
| `ta` | Tamil · தமிழ் |

Change under **Settings → Appearance → Scripture Content Language**. Headings can use a different language under **Headings & App Language** — the two axes are independent. Chapter **intros** are localized with fallbacks; chapter **titles** currently ship in Telugu and English (others fall back).

### Daily practice
- Deterministic **today’s verse** (same calendar day → same verse each year)
- Streak + daily reading goal
- **Local notifications** — next 30 days at your time; tap opens that day’s verse
- **Android home-screen widget** — today’s verse (open the app once after install to sync)

### Explore & keep
- **20** topic tiles (anger, fear, loneliness, seeking peace, …)
- Full-corpus search by word, feeling, or verse reference
- Save / unsave · dedicated Saved tab · editable reflections
- Share cards (image on native; caption + link fallback on web) · surprise verse discovery
- Verse recitation audio with chapter auto-advance

### Design
- Cream / gold Liquid Glass light theme · obsidian Liquid Glass dark theme (iOS native blur; Android translucent fallback)
- Single Literata typeface across the app (platform font fallback for Indic), ornaments, haptics + motion
- Three pillars: **Home · Explore · Saved**, plus a Settings gear (Direction 04)

---

## Stack

| Layer | Choice |
|-------|--------|
| Runtime | Expo SDK **58**, React Native **0.88**, React **19.3** |
| Navigation | Expo Router |
| UI | React Native Paper + custom tokens (`theme/design-tokens.ts`) |
| Motion | Reanimated · Gesture Handler · Haptics |
| Audio | `expo-audio` |
| Storage | AsyncStorage |
| Notifications | `expo-notifications` (rolling DATE schedules) |
| Share | `react-native-view-shot` · `expo-sharing` |
| Native | Android AppWidget + Kotlin module · iOS WidgetKit extension + Swift module |

**Naming (intentional):** npm package and URL scheme are `bagavadgita`; display name is **Bhagavad Gita**. Deep links: `bagavadgita://`.

---

## Quick start

**Need:** Node.js 22.13+, npm, JDK 17+ for Android, and Android Studio / Xcode 27.1 for device builds. Notifications and the widget need a **native build** (not Expo Go on Android).

```bash
git clone https://github.com/JathinShyam/BagavadGitaApp.git
cd BagavadGitaApp
npm install
npm run start
```

```bash
npm run android   # Expo run:android
npm run ios       # Expo run:ios
npm run lint
npm run test      # Jest (one-shot)
npm run test:watch
```

---

## Screens

| Screen | What it does |
|--------|----------------|
| **Home** | Today’s verse, streak, chapter list |
| **Explore** | Topic grid and full-corpus search |
| **Saved** | Bookmarks and reflections |
| **Settings** | Theme, language axes, goal, notifications, reset |
| **Chapter** | Hero, progress, resume, verse cards |
| **Verse** | Sloka / meanings / commentary / audio / notes / share |
| **Onboarding** | First-run + optional daily reminder |

### Repo layout

```text
app/            Expo Router screens (keep thin)
components/     ui/, verse/, modals/, practice/
constants/      routes, languages, storage keys, chapter meta
context/        theme, language, reading progress
data/           verses, chapters, explore categories, paths
lib/            daily verse, notifications, widget, content helpers
services/       share-card capture
theme/          design tokens + shared styles
android/ ios/   native projects (widgets on both)
docs/           README screenshots + store listing
__tests__/      catalog integrity + habit helpers
```

Contributor conventions and feature touchpoints: **[`AGENTS.md`](AGENTS.md)**.

---

## Content model

- **Verse id:** `{chapter}-{verse_number}` → `2-47`, `16-1-3`
- **Locale payload:** `verse.content[lang]` for `te` | `en` | `hi` | `ta`
- **Resolvers:** `lib/verse-content.ts` · stored as `STORAGE_KEYS.CONTENT_LANGUAGE`
- Explore verse ids must exist in the catalog → `__tests__/category-verse-ids.test.ts`

How to add another language: [`data/verses/ADDING_LANGUAGES.md`](data/verses/ADDING_LANGUAGES.md).

---

## Notifications

A **rolling window of one-shot DATE notifications** (not one repeating alarm):

1. Schedules the next **30 days** at the chosen time
2. Tray text includes that day’s verse preview  
3. Reschedules on app foreground and preference changes  
4. Tap opens that day’s verse; handled ids are cleared so a normal launch does not re-open the last notification  

| File | Role |
|------|------|
| `lib/daily-verse.ts` | Day-index selection |
| `lib/daily-verse-notifications.ts` | Schedule / cancel |
| `lib/notification-availability.ts` | Expo Go guard |
| `app/_layout.tsx` | Lifecycle + tap routing |

> **Android Expo Go:** notifications are unavailable for this setup. Use `npx expo run:android` or `eas build --profile development`.

---

## Home-screen widget

### Android

| Piece | Path |
|-------|------|
| Provider | `android/app/src/main/java/com/jathinshyam/BagavadGita/DailyVerseWidgetProvider.kt` |
| Bridge | `…/WidgetDataModule.kt` |
| JS sync | `lib/widget-data.ts` (app lifecycle in `_layout.tsx`) |
| Layout | 4×4 default (`daily_verse_widget.xml`) with a compact fallback for smaller sizes |

**Setup:** install build → open the app once → long-press home screen → **Widgets → Bhagavad Gita → Daily Verse**.

### iOS

The WidgetKit target `ios/DailyVerseWidget` is wired into `BagavadGita.xcodeproj`
and shares data through the `group.com.bhagavadgita.ios` App Group
(`WidgetDataModule.swift` writes, `DailyVerseWidget.swift` reads). It has not
yet been built or verified on a device — treat the iOS widget as **unshipped**
until that build passes.

---

## Builds

[`eas.json`](eas.json) profiles:

| Profile | Artifact | Use when |
|---------|----------|----------|
| `development` | Dev client | Feature work, notifications |
| `preview` / `release` | **APK** | Sideload / internal sharing |
| `production` | AAB | Play Store (optional) |

```bash
eas build --platform android --profile release        # APK
eas build --platform android --profile development    # dev client
```

CI (`.github/workflows/android-release.yml`) builds the **APK** on tag pushes (and runs on PRs to `main` / `master` / `dev`).

---

## Quality

```bash
npm run lint
npm run test
```

- Category ↔ catalog: `__tests__/category-verse-ids.test.ts`
- Habit / date helpers: `__tests__/habit-helpers.test.ts`
- Smoke: Home → Chapter → Verse → Save → Settings (theme, language, notifications)

---

## Troubleshooting

**Reanimated / Worklets mismatch** after upgrades:

```bash
npm install
npx expo start --clear
npx expo run:android   # rebuild native if still broken
```

Rebuild native when Expo SDK, Reanimated, or Worklets versions change.

**No notifications in Expo Go (Android)** — expected; use a dev build.

**Widget empty / “open app to refresh”** — open the app to sync, then remove and re-add the widget if needed.

---

## Contributing

1. Keep `app/` thin — put logic in `lib/`, `hooks/`, `components/`
2. Navigate with `ROUTES` / `DEEP_LINKS` from `constants/routes.ts` only
3. Add AsyncStorage keys only in `constants/storage-keys.ts`
4. Colors via `useAppTheme()` · tokens in `theme/design-tokens.ts`
5. Prefer shared UI (`GoldCard`, ornaments, `VerseListCard`, …)

| Doc | For |
|-----|-----|
| [`AGENTS.md`](AGENTS.md) | Stack map, conventions, feature index |
| [`.cursor/rules/`](.cursor/rules/) | Persistent project rules |
| [`.cursor/skills/`](.cursor/skills/) | UI polish · verse content · practice systems |

---

## Links

- **Source:** [github.com/JathinShyam/BagavadGitaApp](https://github.com/JathinShyam/BagavadGitaApp)
- **Website:** [gita.elevenpoint.ca](https://gita.elevenpoint.ca/)
- **Privacy:** [gita.elevenpoint.ca/privacy](https://gita.elevenpoint.ca/privacy/)
- **Terms:** [gita.elevenpoint.ca/terms](https://gita.elevenpoint.ca/terms/)

Legal pages live in `site/public/`. Update the “Last updated” line there when policies change.

---

<p align="center">
  <strong>कर्मण्येवाधिकारस्ते मा फलेषु कदाचन</strong><br />
  <em>You have a right to perform your prescribed duty, but you are not entitled to the fruits of action.</em><br />
  <sub>Bhagavad Gita 2.47</sub>
</p>

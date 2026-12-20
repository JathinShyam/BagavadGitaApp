# AGENTS.md — Bhagavad Gita App

Instructions for AI coding agents working in this repository.

## What this is

Expo + React Native (SDK 58) scripture app for daily Bhagavad Gita reading: chapters/verses, Explore topics, saved verses, streaks, local notifications, share cards, and an Android home-screen widget (iOS extension built but unverified).

Package name in npm is `bagavadgita`; app display name is **Bhagavad Gita**. Deep-link scheme: `bagavadgita`.

## Stack (do not reinvent)

| Layer | Choice |
|-------|--------|
| Framework | Expo 58, RN 0.88, React 19.3 |
| Routes | Expo Router (`app/`) |
| UI | React Native Paper + custom cream/gold theme |
| Motion | Reanimated + Gesture Handler + Haptics |
| Persistence | AsyncStorage (`constants/storage-keys.ts`) |
| Path alias | `@/` → repo root (`tsconfig` / Jest `moduleNameMapper`) |

## Navigation (source of truth)

Direction 04 replaced the four-tab bar with **three pillars + a Settings gear**:

1. **Home** (`index`) — daily practice, chapters, streak  
2. **Explore** — moods / topics / search
3. **Saved** — bookmarks and reflections

**Settings** is a transparent modal sheet at `app/settings.tsx`, opened from the 40×40 gear in the shared `TopBar`. The floating `FloatingTabBar` (`components/navigation/FloatingTabBar.tsx`) is the only bottom navigation; Home’s “Continue reading” card lives in the page (`components/home/ContinueReadingCard.tsx`). There is no global mini audio strip.

Do not add Read / Bookmarks / Yoga / Search / Library / Profile tabs. Do not reintroduce a Settings tab; the gear is the single entry point.

## Directory map

```text
app/                 # Routes only — keep thin; push logic to lib/hooks/components
components/          # ui/, verse/, modals/, practice/
constants/           # routes, storage keys, chapter metadata, topic icons
context/             # theme + reading progress providers
data/                # verses, explore categories, reading paths, chapter details
hooks/               # useAppTheme, useReadingProgress, …
lib/                 # daily verse, notifications, widgets, paths, milestones
services/            # share-card capture
theme/               # design-tokens.ts, screen-styles.ts
types/               # Verse, progress, notes
__tests__/           # Jest — category IDs, habit helpers
docs/                # README screenshots + store listing
android/ ios/        # Native projects (widgets on both)
```

## Non-negotiable conventions

1. **Navigation** — Use `ROUTES` / `DEEP_LINKS` from `constants/routes.ts`. No hardcoded `/verses/...` strings in UI.
2. **Theme** — Use `useAppTheme()` colors. Tokens live in `theme/design-tokens.ts` (`Palette.light` / `Palette.dark`). Modes: `light`, `dark`, `system` — light uses the Liquid Glass look (`isGlass` is true for light; legacy saved `glass` migrates to `light`), and dark uses the matching dark Liquid-Glass canvas with translucent surfaces. Primary gold: light `#B8860B`, dark `#E6B74A`, light text gold `#7A5710`. Light canvas `#F3EDE0`. Use `GlassSurface` for glass chrome; iOS gets native blur, Android uses the documented translucent fallback. Respect `reduceTransparency`.
3. **Typography** — Use the named `Type` tokens in `theme/design-tokens.ts` (`display`, `title`, `heading`, `sloka`, `reading`, `readingSm`, `body`, `bodySm`, `label`, `caption`). **One typeface across the app**: **Literata** (all text renders through `components/ui/AppText`), with weight/size/line-height carrying hierarchy. Literata has no Indic glyphs; `AppText` falls back to the platform’s default system font for Telugu/Hindi/Tamil (never force a Latin/serif family that can drop glyphs). English sloka may be italic; Indic stays upright. **Tracking is Latin-only** — never set `letterSpacing` on scripture or localized content; it breaks Indic conjuncts (BUG-026).
4. **Storage keys** — Add new AsyncStorage keys only via `constants/storage-keys.ts`.
5. **Verse IDs** — Format `"{chapter}-{verse_number}"` (e.g. `2-47`, `16-1-3`). Explore category verse lists must exist in catalog; covered by `__tests__/category-verse-ids.test.ts`.
6. **Language axes** — Scripture body uses `contentLanguage` under `verse.content[lang]` (`te` | `en` | `hi` | `ta`), resolved via `lib/verse-content.ts` and `useContentLanguage().language`. App chrome/headings use `uiLanguage` from the same provider; `useTranslation()` is bound to it. Preference keys: `STORAGE_KEYS.CONTENT_LANGUAGE` and `STORAGE_KEYS.UI_LANGUAGE`. Chapter/topic/path names follow content language; tabs/buttons follow UI language. Do not read `teluguSloka` (removed). Chapter intros: `descriptions[lang]` via `getChapterDescription()`.
7. **Screens stay readable** — Prefer shared pieces in `components/ui` (`GoldCard`, `OrnamentalDivider`, `DiamondDivider`, `IOSToggle`, `ScreenCornerArt`) over one-off chrome.
8. **Visual truth** — README previews: `docs/screenshots/01-home.jpg` … `06-settings.jpg`. Match cream/gold light UI and the 3-pillar floating dock when editing marketing shots.
9. **Scope** — Change only what the task needs. No drive-by refactors, no unsolicited README novels, no commit unless asked.

## Feature touchpoints

| Feature | Start here |
|---------|------------|
| Daily verse | `lib/daily-verse.ts` |
| Notifications (30-day DATE window) | `lib/daily-verse-notifications.ts`, `lib/notification-availability.ts` |
| Widget sync | `lib/widget-data.ts`, Android `DailyVerseWidgetProvider.kt` / `WidgetDataModule.kt` |
| Reading paths | `lib/reading-paths.ts`, `data/reading-paths.ts` |
| Chapter audio queue | `context/audio-queue-context.tsx`, `components/verse/VerseFolioBody.tsx` |
| Reflections | `app/(main)/saved.tsx`, `lib/verse-notes.ts` |
| Progress / streak | `hooks/useReadingProgress.ts`, `context/reading-progress-context.tsx` |
| Share cards | `services/verse-share.tsx`, `components/verse/ShareCard.tsx` |
| Explore topics | `data/explore-categories.ts`, `constants/topic-icons.ts` |
| Verse content | `data/verses/chapters/chapter-NN.ts`, `lib/verse-content.ts`, `constants/languages.ts` |
| Content language | `context/language-context.tsx`, Settings → Appearance |

## Commands

```bash
npm install
npm run start          # Expo dev server
npm run android        # Native Android
npm run ios            # Native iOS
npm run lint
npm run test           # Jest (one-shot)
npm run test:watch
npx expo-doctor
```

Use Node 22.13+ and JDK 17+ for Android native builds. Android notifications need a **dev build**, not Expo Go (`lib/notification-availability.ts`).

After Reanimated/worklets upgrades: clear cache / rebuild native (`README` troubleshooting).

## Testing expectations

- After Explore category or verse-ID edits: run category ID test (or full Jest).
- Prefer extending `__tests__/` for data integrity over snapshot spam.
- Manual: Home → Chapter → Verse → Save → Settings theme/notifications when touching those flows.

## Design posture (UI work)

- Cream/gold spiritual aesthetic; respect light + dark tokens.
- Ornament assets under `assets/images/` (lotus, filigree, topic BGs, silhouette icons). Tint line-art with `colors.primary` when appropriate.
- Prefer atmosphere (gradients, ornaments) over flat generic Material chrome — but stay consistent with existing screens, not a new design language.
- Avoid purple-on-white AI clichés; this app already has a defined look.

## Agent docs in this repo

| Path | Purpose |
|------|---------|
| [AGENTS.md](AGENTS.md) | This file — always-on project orientation |
| [.cursor/rules/](.cursor/rules/) | Persistent Cursor rules (core / UI / verse data) |
| [.cursor/skills/](.cursor/skills/) | Task skills (UI polish, verse content, practice systems) |
| [docs/store/listing.md](docs/store/listing.md) | Store listing copy — the single source for both stores |

Read the matching skill when the user asks for UI polish, verse/category content changes, or practice/notification/widget work.

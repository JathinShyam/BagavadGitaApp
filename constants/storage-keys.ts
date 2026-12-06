/**
 * AsyncStorage keys used across the app.
 */
export const STORAGE_KEYS = {
  AUTO_PLAY_AUDIO: "autoPlayAudio",
  SAVED_VERSES: "savedVerses",
  ONBOARDING: "hasCompletedOnboarding",
  /** The branded cold-start intro plays once per install (review finding P1). */
  LAUNCH_INTRO_SHOWN: "launchIntroShown",
  THEME: "theme",
  /** Glass accessibility fallback: solid surfaces instead of blur. */
  REDUCE_TRANSPARENCY: "reduceTransparency",
  /** Scripture content language (`te` | `en` | `hi` | `ta`). */
  CONTENT_LANGUAGE: "contentLanguage",
  /** Headings / app chrome language; independent of scripture content. */
  UI_LANGUAGE: "uiLanguage",
  /** Horizontal swipe vs vertical scroll between verses. */
  VERSE_NAV_MODE: "verseNavMode",
  /** Per-chapter resume positions. */
  LAST_VERSE_BY_CHAPTER: "lastVerseByChapter",
  /** Pausable, per-path progress (replaces destructive ACTIVE_PATH writes). */
  PATH_PROGRESS: "pathProgress",
  /** Continuous audio queue position. */
  AUDIO_QUEUE_POSITION: "audioQueuePosition",
  /** Daily goal preference: 1, 3, or 5 verses. */
  DAILY_VERSE_GOAL: "dailyVerseGoal",
  READING_PROGRESS: "readingProgress",
  READING_STREAK: "readingStreak",
  LAST_READ_VERSE: "lastReadVerse",
  READING_ACTIVITY: "readingActivity",
  STREAK_FREEZES: "streakFreezes",
  VERSE_NOTES: "verseNotes",
  ACTIVE_PATH: "activeReadingPath",
  WIDGET_NUDGE_DISMISSED: "widgetNudgeDismissedUntil",
  MILESTONES_SEEN: "milestonesSeen",
  /** Last notification response id already used for in-app navigation (dedupe cold starts). */
  LAST_HANDLED_NOTIFICATION: "lastHandledNotificationResponseId",
  /** Daily verse reminder preferences (Settings → Notifications). */
  DAILY_VERSE_NOTIFICATIONS_ENABLED: "dailyVerseNotificationsEnabled",
  DAILY_VERSE_NOTIFICATION_TIME: "dailyVerseNotificationTime",
  /** Version of the scheduled-notification scheme; bump when identifiers change. */
  NOTIFICATION_SCHEDULE_VERSION: "notificationScheduleVersion",
} as const;

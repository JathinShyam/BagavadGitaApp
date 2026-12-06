import React, { useState, useEffect, useCallback, useRef, createContext, useContext } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { CHAPTER_VERSE_COUNTS } from "@/constants/chapter-verse-counts";
import { DAILY_VERSE_GOAL } from "@/constants/milestones";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { addDaysToDateKey, getLocalDateKey } from "@/lib/date-keys";
import {
  DEFAULT_REMINDER_TIME,
  getAtRiskMoment,
} from "@/lib/streak-at-risk";
import {
  getStoredPreferences,
  scheduleStreakAtRiskNotification,
} from "@/lib/daily-verse-notifications";
import { getCoveredVerseCount } from "@/lib/verse-progress";
import { computeNextStreak, creditDayAsRead, reconcileStreak } from "@/lib/streak";
import {
  EMPTY_FREEZES,
  awardFreezeIfEarned,
  loadStreakFreezes,
  protectMissedDays,
  saveStreakFreezes,
} from "@/lib/streak-freeze";
import type {
  LastReadVerse,
  LastVerseByChapter,
  ReadingActivity,
  ReadingProgress,
  ReadingStreak,
  StreakFreezeState,
} from "@/types";

export const CHAPTER_VERSES = CHAPTER_VERSE_COUNTS;

export type MarkVerseAsReadResult = {
  isNewCompletion: boolean;
  totalVerses: number;
  wasNewlyRead: boolean;
  currentStreak: number;
  dailyGoalJustCompleted: boolean;
};

interface ReadingProgressContextValue {
  progress: ReadingProgress;
  loading: boolean;
  activity: ReadingActivity;
  markVerseAsRead: (
    chapterId: number,
    verseNumber: string
  ) => Promise<MarkVerseAsReadResult>;
  isVerseRead: (chapterId: number, verseNumber: string) => boolean;
  getChapterProgress: (chapterId: number) => number;
  isChapterComplete: (chapterId: number) => boolean;
  isLastVerseInChapter: (chapterId: number, verseNumber: string) => boolean;
  getTotalProgress: () => number;
  resetChapterProgress: (chapterId: number) => Promise<void>;
  resetAllProgress: () => Promise<void>;
  CHAPTER_VERSES: { [key: number]: number };
  streak: ReadingStreak;
  /** Lotus freezes in hand plus the days they have covered. */
  freezes: StreakFreezeState;
  lastReadVerseId: string | null;
  lastVerseByChapter: LastVerseByChapter;
  setLastReadVerse: (verseId: string) => Promise<void>;
  getLastVerseForChapter: (chapterId: number | string) => string | null;
  getVersesReadOnDate: (dateKey: string) => number;
  getActivityMap: () => ReadingActivity;
  isDailyGoalComplete: (dateKey?: string) => boolean;
  dailyGoal: number;
  setDailyGoal: (goal: 1 | 3 | 5) => Promise<void>;
  isStreakAtRisk: () => boolean;
  /** Re-read the reminder time so the at-risk moment follows Settings. */
  refreshReminderTime: () => Promise<void>;
}

const ReadingProgressContext = createContext<ReadingProgressContextValue | null>(null);

export function ReadingProgressProvider({ children }: { children: React.ReactNode }) {
  const [progress, setProgress] = useState<ReadingProgress>({});
  const [loading, setLoading] = useState(true);
  const [activity, setActivity] = useState<ReadingActivity>({});
  const [streak, setStreak] = useState<ReadingStreak>({
    currentStreak: 0,
    longestStreak: 0,
    lastReadDate: null,
  });
  const [freezes, setFreezes] = useState<StreakFreezeState>(EMPTY_FREEZES);
  // The reader's own reminder time sets when the flame starts to worry.
  const [atRiskMoment, setAtRiskMoment] = useState(getAtRiskMoment(DEFAULT_REMINDER_TIME));
  const [dailyGoal, setDailyGoalState] = useState<number>(DAILY_VERSE_GOAL);
  const [lastReadVerse, setLastReadVerseState] = useState<LastReadVerse>({
    verseId: null,
    updatedAt: null,
  });
  const [lastVerseByChapter, setLastVerseByChapter] = useState<LastVerseByChapter>({});

  // Keep latest snapshots for serialized markVerseAsRead writes.
  const progressRef = useRef(progress);
  const activityRef = useRef(activity);
  const streakRef = useRef(streak);
  const freezesRef = useRef(freezes);
  const lastVerseByChapterRef = useRef(lastVerseByChapter);
  const markQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  progressRef.current = progress;
  activityRef.current = activity;
  streakRef.current = streak;
  freezesRef.current = freezes;
  lastVerseByChapterRef.current = lastVerseByChapter;

  const loadProgress = useCallback(async () => {
    try {
      const [
        storedProgress,
        storedStreak,
        storedLastRead,
        storedActivity,
        storedFreezes,
        storedReminderTime,
        storedLastByChapter,
        storedDailyGoal,
      ] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.READING_PROGRESS),
        AsyncStorage.getItem(STORAGE_KEYS.READING_STREAK),
        AsyncStorage.getItem(STORAGE_KEYS.LAST_READ_VERSE),
        AsyncStorage.getItem(STORAGE_KEYS.READING_ACTIVITY),
        loadStreakFreezes(),
        AsyncStorage.getItem(STORAGE_KEYS.DAILY_VERSE_NOTIFICATION_TIME),
        AsyncStorage.getItem(STORAGE_KEYS.LAST_VERSE_BY_CHAPTER),
        AsyncStorage.getItem(STORAGE_KEYS.DAILY_VERSE_GOAL),
      ]);

      const parsedGoal = Number(storedDailyGoal);
      if (parsedGoal === 1 || parsedGoal === 3 || parsedGoal === 5) {
        setDailyGoalState(parsedGoal);
      }

      setAtRiskMoment(
        getAtRiskMoment(storedReminderTime ?? DEFAULT_REMINDER_TIME)
      );

      if (storedProgress) {
        setProgress(JSON.parse(storedProgress));
      }
      if (storedStreak) {
        try {
          const parsed = JSON.parse(storedStreak);
          const loaded: ReadingStreak = {
            currentStreak: parsed.currentStreak ?? 0,
            longestStreak: parsed.longestStreak ?? 0,
            lastReadDate: parsed.lastReadDate ?? null,
          };
          // A streak cannot survive a missed day, but the stored value can —
          // reconcile before showing it (BUG-019). A lotus freeze covers a
          // missed day first, so a saved streak never looks broken.
          const today = getLocalDateKey();
          const protectedStreak = protectMissedDays(loaded, today, storedFreezes);
          const reconciled = reconcileStreak(protectedStreak.streak, today);
          streakRef.current = reconciled;
          setStreak(reconciled);
          if (reconciled !== loaded) {
            await AsyncStorage.setItem(STORAGE_KEYS.READING_STREAK, JSON.stringify(reconciled));
          }

          const nextFreezes = awardFreezeIfEarned(
            protectedStreak.freezes,
            reconciled.currentStreak
          );
          freezesRef.current = nextFreezes;
          setFreezes(nextFreezes);
          if (nextFreezes !== storedFreezes) {
            await saveStreakFreezes(nextFreezes);
          }
        } catch {}
      }
      if (storedLastRead) {
        try {
          const parsed = JSON.parse(storedLastRead);
          setLastReadVerseState({
            verseId: parsed.verseId ?? null,
            updatedAt: parsed.updatedAt ?? null,
          });
        } catch {}
      }

      if (storedLastByChapter) {
        try {
          const parsed = JSON.parse(storedLastByChapter) as LastVerseByChapter;
          setLastVerseByChapter(parsed ?? {});
        } catch {}
      } else if (storedLastRead) {
        // One-time migration for installs that only have the global pointer.
        try {
          const parsed = JSON.parse(storedLastRead) as LastReadVerse;
          if (parsed.verseId) {
            const chapterId = parsed.verseId.split("-")[0];
            if (chapterId) {
              const migrated: LastVerseByChapter = {
                [chapterId]: {
                  verseId: parsed.verseId,
                  updatedAt: parsed.updatedAt ?? new Date().toISOString(),
                },
              };
              setLastVerseByChapter(migrated);
              AsyncStorage.setItem(
                STORAGE_KEYS.LAST_VERSE_BY_CHAPTER,
                JSON.stringify(migrated)
              ).catch(() => {});
            }
          }
        } catch {}
      }
      if (storedActivity) {
        try {
          setActivity(JSON.parse(storedActivity));
        } catch {}
      }
      if (!storedStreak) {
        freezesRef.current = storedFreezes;
        setFreezes(storedFreezes);
      }
    } catch (error) {
      console.error("Error loading reading progress:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  const saveProgress = useCallback(async (newProgress: ReadingProgress) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.READING_PROGRESS, JSON.stringify(newProgress));
    } catch (error) {
      console.error("Error saving reading progress:", error);
    }
  }, []);

  const saveStreak = useCallback(async (data: ReadingStreak) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.READING_STREAK, JSON.stringify(data));
    } catch (error) {
      console.error("Error saving reading streak:", error);
    }
  }, []);

  /**
   * Decay the streak against the calendar. Runs at load and whenever the app
   * returns to the foreground, so a missed day is reflected in the chip without
   * waiting for the next read (BUG-019).
   */
  const reconcileStreakForToday = useCallback(() => {
    const current = streakRef.current;
    const today = getLocalDateKey();
    const protectedStreak = protectMissedDays(current, today, freezesRef.current);
    const next = reconcileStreak(protectedStreak.streak, today);
    const nextFreezes = awardFreezeIfEarned(
      protectedStreak.freezes,
      next.currentStreak
    );

    if (next !== current) {
      streakRef.current = next;
      setStreak(next);
      saveStreak(next);
    }
    if (nextFreezes !== freezesRef.current) {
      freezesRef.current = nextFreezes;
      setFreezes(nextFreezes);
      saveStreakFreezes(nextFreezes);
    }
  }, [saveStreak]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") reconcileStreakForToday();
    });
    return () => subscription.remove();
  }, [reconcileStreakForToday]);

  const saveActivity = useCallback(async (data: ReadingActivity) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.READING_ACTIVITY, JSON.stringify(data));
    } catch (error) {
      console.error("Error saving reading activity:", error);
    }
  }, []);

  const saveLastReadVerse = useCallback(async (data: LastReadVerse) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_READ_VERSE, JSON.stringify(data));
    } catch (error) {
      console.error("Error saving last read verse:", error);
    }
  }, []);

  const saveLastVerseByChapter = useCallback(async (data: LastVerseByChapter) => {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.LAST_VERSE_BY_CHAPTER,
        JSON.stringify(data)
      );
    } catch (error) {
      console.error("Error saving per-chapter reading positions:", error);
    }
  }, []);

  const getLastVerseForChapter = useCallback(
    (chapterId: number | string) =>
      lastVerseByChapterRef.current[String(chapterId)]?.verseId ?? null,
    []
  );

  const markVerseAsRead = useCallback(
    (chapterId: number, verseNumber: string): Promise<MarkVerseAsReadResult> => {
      const run = async (): Promise<MarkVerseAsReadResult> => {
      const chapterKey = chapterId.toString();
      const verseKey = `${chapterId}-${verseNumber}`;
      const totalVerses = CHAPTER_VERSES[chapterId] || 0;
      const todayKey = getLocalDateKey();

      const currentProgress = progressRef.current;
      const chapterProgress = currentProgress[chapterKey] || {
        versesRead: [] as string[],
        totalVerses,
        isComplete: false,
      };
      const alreadyRead = chapterProgress.versesRead.includes(verseKey);

      // Daily credit is independent of whether the verse is new to the user:
      // re-reading still marks the day as read and keeps the streak alive
      // (BUG-018). Without this, Home's "Continue reading" — which by
      // definition reopens an already-read verse — could never count.
      const currentActivity = activityRef.current;
      const nextActivity = creditDayAsRead(currentActivity, todayKey, !alreadyRead);
      if (nextActivity !== currentActivity) {
        activityRef.current = nextActivity;
        setActivity(nextActivity);
        await saveActivity(nextActivity);
      }
      // Reading now makes tonight's nudge untrue; scheduling happens once the
      // streak is saved below, so tomorrow's nudge carries the new count.

      const dailyGoalJustCompleted =
        (currentActivity[todayKey] ?? 0) < dailyGoal &&
        (nextActivity[todayKey] ?? 0) >= dailyGoal;

      const currentStreak = streakRef.current;
      const nextStreak = computeNextStreak(currentStreak, todayKey);
      if (nextStreak !== currentStreak) {
        streakRef.current = nextStreak;
        setStreak(nextStreak);
        await saveStreak(nextStreak);
      }

      // Rebuild the nudge window from the freshly saved state: today's read
      // cancels tonight and schedules tomorrow's (review finding P1).
      scheduleStreakAtRiskNotification().catch(() => {});

      // Every seventh day of a live streak puts another lotus in hand.
      const currentFreezes = freezesRef.current;
      const nextFreezes = awardFreezeIfEarned(
        currentFreezes,
        nextStreak.currentStreak
      );
      if (nextFreezes !== currentFreezes) {
        freezesRef.current = nextFreezes;
        setFreezes(nextFreezes);
        await saveStreakFreezes(nextFreezes);
      }

      if (alreadyRead) {
        return {
          isNewCompletion: false,
          totalVerses,
          wasNewlyRead: false,
          currentStreak: nextStreak.currentStreak,
          dailyGoalJustCompleted,
        };
      }

      const newVersesRead = [...chapterProgress.versesRead, verseKey];
      const coveredCount = getCoveredVerseCount(chapterId, newVersesRead, totalVerses);
      const chapterIsComplete = coveredCount >= totalVerses;
      const wasComplete = chapterProgress.isComplete;
      const isNewCompletion = !wasComplete && chapterIsComplete;

      const newProgress: ReadingProgress = {
        ...currentProgress,
        [chapterKey]: {
          versesRead: newVersesRead,
          totalVerses,
          isComplete: chapterIsComplete,
          completedAt: chapterIsComplete ? new Date().toISOString() : undefined,
        },
      };
      progressRef.current = newProgress;
      setProgress(newProgress);
      await saveProgress(newProgress);

      return {
        isNewCompletion,
        totalVerses,
        wasNewlyRead: true,
        currentStreak: nextStreak.currentStreak,
        dailyGoalJustCompleted,
      };
      };
      const queued = markQueueRef.current.then(run);
      markQueueRef.current = queued.catch(() => {});
      return queued;
    },
    [saveProgress, saveActivity, saveStreak, dailyGoal]
  );

  const isVerseRead = useCallback(
    (chapterId: number, verseNumber: string) => {
      const chapterKey = chapterId.toString();
      const verseKey = `${chapterId}-${verseNumber}`;
      return progress[chapterKey]?.versesRead.includes(verseKey) || false;
    },
    [progress]
  );

  const getChapterProgress = useCallback(
    (chapterId: number) => {
      const chapterKey = chapterId.toString();
      const chapterProgress = progress[chapterKey];
      if (!chapterProgress || chapterProgress.totalVerses <= 0) return 0;
      const coveredCount = getCoveredVerseCount(
        chapterId,
        chapterProgress.versesRead,
        chapterProgress.totalVerses
      );
      return Math.round((coveredCount / chapterProgress.totalVerses) * 100);
    },
    [progress]
  );

  const isChapterComplete = useCallback(
    (chapterId: number) => {
      const chapterKey = chapterId.toString();
      const chapterProgress = progress[chapterKey];
      if (!chapterProgress) return false;
      const coveredCount = getCoveredVerseCount(
        chapterId,
        chapterProgress.versesRead,
        chapterProgress.totalVerses
      );
      return coveredCount >= chapterProgress.totalVerses;
    },
    [progress]
  );

  const isLastVerseInChapter = useCallback((chapterId: number, verseNumber: string) => {
    const totalVerses = CHAPTER_VERSES[chapterId] || 0;
    const verseNumbers = verseNumber.split("-").map(Number);
    const lastVerseNum = Math.max(...verseNumbers);
    return lastVerseNum >= totalVerses;
  }, []);

  const getTotalProgress = useCallback(() => {
    const totalVerses = Object.values(CHAPTER_VERSES).reduce((a, b) => a + b, 0);
    if (totalVerses <= 0) return 0;
    const totalRead = Object.entries(progress).reduce((acc, [chapterKey, chapter]) => {
      const chapterId = Number(chapterKey);
      if (!Number.isFinite(chapterId)) return acc;
      const coveredCount = getCoveredVerseCount(chapterId, chapter.versesRead, chapter.totalVerses);
      return acc + coveredCount;
    }, 0);
    return Math.round((totalRead / totalVerses) * 100);
  }, [progress]);

  const resetChapterProgress = useCallback(
    async (chapterId: number) => {
      const chapterKey = chapterId.toString();
      setProgress((prev) => {
        const newProgress = { ...prev };
        delete newProgress[chapterKey];
        saveProgress(newProgress);
        return newProgress;
      });
    },
    [saveProgress]
  );

  /** Wipes chapter progress, streak, activity, and last-read — state and storage. */
  const resetAllProgress = useCallback(async () => {
    const emptyStreak = { currentStreak: 0, longestStreak: 0, lastReadDate: null };
    const emptyLastRead = { verseId: null, updatedAt: null };
    progressRef.current = {};
    activityRef.current = {};
    streakRef.current = emptyStreak;
    freezesRef.current = EMPTY_FREEZES;
    setProgress({});
    setActivity({});
    setStreak(emptyStreak);
    setFreezes(EMPTY_FREEZES);
    setLastReadVerseState(emptyLastRead);
    lastVerseByChapterRef.current = {};
    setLastVerseByChapter({});
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.READING_PROGRESS,
        STORAGE_KEYS.READING_STREAK,
        STORAGE_KEYS.READING_ACTIVITY,
        STORAGE_KEYS.LAST_READ_VERSE,
        STORAGE_KEYS.LAST_VERSE_BY_CHAPTER,
        STORAGE_KEYS.STREAK_FREEZES,
        STORAGE_KEYS.ACTIVE_PATH,
        STORAGE_KEYS.PATH_PROGRESS,
      ]);
    } catch (error) {
      console.error("Error resetting reading progress:", error);
    }
  }, []);

  const setLastReadVerse = useCallback(
    async (verseId: string) => {
      const payload: LastReadVerse = {
        verseId,
        updatedAt: new Date().toISOString(),
      };
      setLastReadVerseState(payload);

      const chapterId = verseId.split("-")[0];
      if (chapterId) {
        const nextMap: LastVerseByChapter = {
          ...lastVerseByChapterRef.current,
          [chapterId]: { verseId, updatedAt: payload.updatedAt ?? new Date().toISOString() },
        };
        lastVerseByChapterRef.current = nextMap;
        setLastVerseByChapter(nextMap);
        await saveLastVerseByChapter(nextMap);
      }

      await saveLastReadVerse(payload);
    },
    [saveLastReadVerse, saveLastVerseByChapter]
  );

  const getVersesReadOnDate = useCallback(
    (dateKey: string) => activity[dateKey] ?? 0,
    [activity]
  );

  const getActivityMap = useCallback(() => activity, [activity]);

  /**
   * Settings owns the reminder time; the flame's "at risk" moment is derived
   * from it. Without this the reader changes the time, comes back to Home, and
   * the flame still worries on the old schedule until the next cold start.
   */
  const refreshReminderTime = useCallback(async () => {
    try {
      const { time } = await getStoredPreferences();
      setAtRiskMoment(getAtRiskMoment(time));
    } catch {
      // Keep the current moment; the next cold start reloads it.
    }
  }, []);

  const isDailyGoalComplete = useCallback(
    (dateKey?: string) => {
      const key = dateKey ?? getLocalDateKey();
      return (activity[key] ?? 0) >= dailyGoal;
    },
    [activity, dailyGoal]
  );

  const setDailyGoal = useCallback(async (goal: 1 | 3 | 5) => {
    setDailyGoalState(goal);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.DAILY_VERSE_GOAL, String(goal));
    } catch {
      // The in-memory preference still applies for this session.
    }
  }, []);

  const isStreakAtRisk = useCallback(() => {
    const today = getLocalDateKey();
    if ((activity[today] ?? 0) >= dailyGoal) return false;
    if (!streak.lastReadDate || streak.currentStreak <= 0) return false;
    const yesterday = addDaysToDateKey(today, -1);
    if (streak.lastReadDate !== yesterday) return false;

    const now = new Date();
    const minutesNow = now.getHours() * 60 + now.getMinutes();
    return minutesNow >= atRiskMoment.hour * 60 + atRiskMoment.minute;
  }, [activity, streak, atRiskMoment, dailyGoal]);

  const value: ReadingProgressContextValue = {
    progress,
    loading,
    activity,
    markVerseAsRead,
    isVerseRead,
    getChapterProgress,
    isChapterComplete,
    isLastVerseInChapter,
    getTotalProgress,
    resetChapterProgress,
    resetAllProgress,
    CHAPTER_VERSES,
    streak,
    freezes,
    lastReadVerseId: lastReadVerse.verseId,
    lastVerseByChapter,
    setLastReadVerse,
    getLastVerseForChapter,
    getVersesReadOnDate,
    getActivityMap,
    isDailyGoalComplete,
    dailyGoal,
    setDailyGoal,
    isStreakAtRisk,
    refreshReminderTime,
  };

  return React.createElement(ReadingProgressContext.Provider, { value }, children);
}

export const useReadingProgress = (): ReadingProgressContextValue => {
  const context = useContext(ReadingProgressContext);
  if (!context) {
    throw new Error("useReadingProgress must be used within a ReadingProgressProvider");
  }
  return context;
};

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  ScrollView,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type ViewInstance,
} from "react-native";
import { Text } from "@/components/ui/AppText";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  ScreenShell,
  SCREEN_BOTTOM_PADDING,
} from "@/components/layout/ScreenShell";
import { BackPill } from "@/components/ui/BackPill";
import { PressableScale } from "@/components/ui/PressableScale";
import { ReflectionSheet } from "@/components/verse/ReflectionSheet";
import { useAppTheme } from "@/hooks/useAppTheme";
import {
  Radius,
  glassRuleHairline,
  glassRuleStrong,
} from "@/theme/design-tokens";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTranslation } from "@/hooks/useTranslation";
import { useAudioQueue } from "@/context/audio-queue-context";
import { useVerseNavMode } from "@/hooks/useVerseNavMode";
import { haptics } from "@/lib/haptics";

import { getVerseNote, setVerseNote } from "@/lib/verse-notes";
import { markPathProgressForVerse } from "@/lib/reading-paths";
import {
  getUnseenMilestoneReached,
  markMilestoneSeen,
} from "@/lib/milestones";
import {
  getVerseCommentary,
  getVerseMeaning,
  getVerseSloka,
} from "@/lib/verse-content";
import { getVerseById } from "@/data/verses/verse-catalog";
import { VERSE_SEQUENCES } from "@/constants/verse-sequences";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { ROUTES, SHARE_URLS } from "@/constants/routes";
import { getRouteParam } from "@/lib/route-params";
import { getAppTitle } from "@/constants/languages";
import type { StreakMilestone } from "@/constants/milestones";
import type { Verse } from "@/types";
import {
  DAY_RIBBON_MS,
  DayCompleteRibbon,
} from "@/components/practice/DayCompleteRibbon";
import { VerseFolioBody } from "@/components/verse/VerseFolioBody";
import { SavedToast } from "@/components/verse/SavedToast";
import CelebrationModal from "@/components/modals/CelebrationModal";
import MilestoneModal from "@/components/modals/MilestoneModal";
import {
  ShareCardView,
  shareVerseCard,
} from "@/services/verse-share";

function adjacentVerse(
  chapterId: number,
  currentVerse: string,
  direction: 1 | -1
): string | null {
  const sequence = VERSE_SEQUENCES[chapterId];
  if (!sequence) return null;
  const index = sequence.findIndex((value) => {
    if (value === currentVerse) return true;
    const parts = value.split("-").map(Number);
    const current = currentVerse.split("-").map(Number);
    if (parts.length === 2) {
      return current.some((number) => number >= parts[0] && number <= parts[1]);
    }
    return false;
  });
  if (index === -1) return null;
  return sequence[index + direction] ?? null;
}

export default function VerseDetailScreen() {
  const { verseId } = useLocalSearchParams<{ verseId: string }>();
  const { colors, isGlass } = useAppTheme();
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const verse = getVerseById(getRouteParam(verseId));
  const {
    isVerseRead,
    markVerseAsRead,
    setLastReadVerse,
  } = useReadingProgress();
  const { prepareVerse, stop } = useAudioQueue();
  const { mode: navMode } = useVerseNavMode();
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const markedVertical = useRef<Set<string>>(new Set());
  const markReadRef = useRef<(entry: Verse) => void>(() => {});
  const markReadFromViewRef = useRef(
    ({ viewableItems }: { viewableItems: { item: string }[] }) => {
      for (const view of viewableItems) {
        const entry = getVerseById(view.item);
        if (entry) markReadRef.current(entry);
      }
    }
  ).current;
  const viewabilityConfig = useRef({
    // Folios are often much taller than the viewport, so a percentage of the
    // folio itself is unreliable; mark a verse once it fills 25% of the screen.
    viewAreaCoveragePercentThreshold: 25,
    minimumViewTime: 150,
  }).current;

  const [activeVerseId, setActiveVerseId] = useState<string | null>(
    verse?.id ?? null
  );
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [saveToast, setSaveToast] = useState<{
    verseId: string;
    saved: boolean;
  } | null>(null);
  const [noteText, setNoteText] = useState("");
  const [showNoteSheet, setShowNoteSheet] = useState(false);
  const [noteSheetVerseId, setNoteSheetVerseId] = useState<string | null>(null);
  const [showDayRibbon, setShowDayRibbon] = useState(false);
  const [ribbonStreak, setRibbonStreak] = useState(0);
  const [showCelebration, setShowCelebration] = useState(false);
  const [milestoneDays, setMilestoneDays] = useState<StreakMilestone | null>(null);
  const [showMilestone, setShowMilestone] = useState(false);
  const [pendingMilestone, setPendingMilestone] = useState<StreakMilestone | null>(null);
  const [shareTarget, setShareTarget] = useState<Verse | null>(null);
  const shareCardRef = useRef<ViewInstance | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const viewabilityConfigCallbackPairs = useRef([
    {
      viewabilityConfig,
      onViewableItemsChanged: markReadFromViewRef,
    },
    {
      // The verse occupying most of the viewport owns the fixed top bar.
      viewabilityConfig: { viewAreaCoveragePercentThreshold: 50 },
      onViewableItemsChanged: ({
        viewableItems,
      }: {
        viewableItems: { item: string }[];
      }) => {
        const current = viewableItems.find((view) => view.item);
        if (!current) return;
        setActiveVerseId((prev) =>
          prev === current.item ? prev : current.item
        );
      },
    },
  ]).current;

  const locale = useMemo(() => {
    if (!verse) return null;
    return {
      sloka: getVerseSloka(verse, language),
      meaning: getVerseMeaning(verse, language),
      commentary: getVerseCommentary(verse, language),
    };
  }, [language, verse]);

  const activeVerse = useMemo(() => {
    if (activeVerseId) {
      const found = getVerseById(activeVerseId);
      if (found) return found;
    }
    return verse;
  }, [activeVerseId, verse]);

  const activeLocale = useMemo(() => {
    if (!activeVerse) return null;
    return {
      sloka: getVerseSloka(activeVerse, language),
      meaning: getVerseMeaning(activeVerse, language),
      commentary: getVerseCommentary(activeVerse, language),
    };
  }, [activeVerse, language]);

  const sealed = verse
    ? isVerseRead(verse.chapter, verse.verse_number)
    : false;

  useEffect(() => {
    if (verse) setActiveVerseId(verse.id);
  }, [verse]);

  useEffect(() => {
    if (!verse) return;
    prepareVerse(verse.id);
  }, [prepareVerse, verse]);

  useEffect(() => {
    if (!activeVerse) return;
    let active = true;
    const targetId = activeVerse.id;
    setLastReadVerse(targetId).catch(() => {});
    setNoteText("");
    getVerseNote(targetId)
      .then((note) => {
        if (active) setNoteText(note?.text ?? "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeVerse, setLastReadVerse]);

  useEffect(() => {
    // There is no global mini player any more; leaving the folio stops audio.
    return () => {
      stop();
    };
  }, [stop]);

  useEffect(() => {
    return () => {
      if (saveToastTimer.current) clearTimeout(saveToastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!verse) return;
    let active = true;
    AsyncStorage.getItem(STORAGE_KEYS.SAVED_VERSES)
      .then((raw) => {
        if (!active) return;
        const saved = raw ? (JSON.parse(raw) as { id: string }[]) : [];
        setSavedIds(new Set(saved.map((item) => item.id)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [verse]);

  useEffect(() => {
    if (!shareTarget || !shareCardRef.current) return;
    const target = shareTarget;
    const frame = requestAnimationFrame(() => {
      void shareVerseCard(
        shareCardRef,
        target.id,
        t("share.caption", {
          app: getAppTitle(language),
          chapter: target.chapter,
          verse: target.verse_number,
        }),
        language
      ).finally(() => setShareTarget(null));
    });
    return () => cancelAnimationFrame(frame);
  }, [language, shareTarget, t]);

  const showSaveToast = useCallback((verseId: string, saved: boolean) => {
    if (saveToastTimer.current) clearTimeout(saveToastTimer.current);
    setSaveToast({ verseId, saved });
    saveToastTimer.current = setTimeout(() => {
      saveToastTimer.current = null;
      setSaveToast(null);
    }, 3200);
  }, []);

  const toggleSave = useCallback(
    async (target: Verse) => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_VERSES);
        const saved = raw ? (JSON.parse(raw) as { id: string }[]) : [];
        if (saved.some((item) => item.id === target.id)) {
          await AsyncStorage.setItem(
            STORAGE_KEYS.SAVED_VERSES,
            JSON.stringify(saved.filter((item) => item.id !== target.id))
          );
          setSavedIds(
            new Set(
              saved
                .filter((item) => item.id !== target.id)
                .map((item) => item.id)
            )
          );
          showSaveToast(target.id, false);
        } else {
          await AsyncStorage.setItem(
            STORAGE_KEYS.SAVED_VERSES,
            JSON.stringify([
              {
                id: target.id,
                chapter: target.chapter,
                verse_number: target.verse_number,
                sloka: getVerseSloka(target, language),
                meaning: getVerseMeaning(target, language),
                commentary: getVerseCommentary(target, language),
              },
              ...saved,
            ])
          );
          setSavedIds(new Set([...saved.map((item) => item.id), target.id]));
          showSaveToast(target.id, true);
        }
      } catch {
        // Saving is a convenience; a failed write must not block reading.
      }
    },
    [language, showSaveToast]
  );

  const changeNote = useCallback(
    (text: string) => {
      setNoteText(text);
      if (!noteSheetVerseId) return;
      if (noteTimer.current) clearTimeout(noteTimer.current);
      noteTimer.current = setTimeout(() => {
        noteTimer.current = null;
        setVerseNote(noteSheetVerseId, text).catch(() => {});
      }, 500);
    },
    [noteSheetVerseId]
  );

  const closeNote = useCallback(() => {
    if (noteTimer.current) {
      clearTimeout(noteTimer.current);
      noteTimer.current = null;
    }
    if (noteSheetVerseId) {
      setVerseNote(noteSheetVerseId, noteText).catch(() => {});
    }
    setShowNoteSheet(false);
  }, [noteSheetVerseId, noteText]);

  const completeReading = useCallback(async (target = verse) => {
    if (!target) return;
    haptics.medium();
    const result = await markVerseAsRead(target.chapter, target.verse_number);
    if (result?.dailyGoalJustCompleted) {
      setRibbonStreak(result.currentStreak);
      setShowDayRibbon(true);
    }
    const delay = result?.dailyGoalJustCompleted ? DAY_RIBBON_MS + 400 : 400;
    if (result?.isNewCompletion) {
      setTimeout(() => setShowCelebration(true), delay);
    }
    if (result?.wasNewlyRead) {
      const milestone = await getUnseenMilestoneReached(result.currentStreak);
      if (milestone) {
        setMilestoneDays(milestone);
        if (result.isNewCompletion) setPendingMilestone(milestone);
        else setTimeout(() => setShowMilestone(true), delay);
      }
      await markPathProgressForVerse(target.id).catch(() => {});
    }
  }, [markVerseAsRead, verse]);

  useEffect(() => {
    markedVertical.current.clear();
  }, [navMode, verse?.chapter]);

  useEffect(() => {
    if (navMode !== "vertical" || !verse) return;
    const sequence = VERSE_SEQUENCES[verse.chapter] ?? [];
    const index = sequence.indexOf(verse.verse_number);
    const firstNumber = index >= 0 ? sequence[index] : sequence[0];
    if (!firstNumber) return;
    const entry = getVerseById(`${verse.chapter}-${firstNumber}`);
    if (entry) markReadRef.current(entry);
  }, [navMode, verse]);

  if (!verse || !locale) {
    return (
      <ScreenShell showTopBar={false}>
        <View style={styles.notFound}>
          <BackPill />
          <Text style={[styles.notFoundText, { color: colors.textMuted }]}>
            {t("verse.notFound")}
          </Text>
        </View>
      </ScreenShell>
    );
  }

  const currentVerse = activeVerse ?? verse;
  const currentLocale = activeLocale ?? locale;
  const previous = adjacentVerse(verse.chapter, verse.verse_number, -1);
  const next = adjacentVerse(verse.chapter, verse.verse_number, 1);
  const sequence = VERSE_SEQUENCES[verse.chapter] ?? [];
  const sequenceIndex = sequence.findIndex((value) => {
    if (value === verse.verse_number) return true;
    const parts = value.split("-").map(Number);
    const current = verse.verse_number.split("-").map(Number);
    if (parts.length === 2) {
      return current.some((number) => number >= parts[0] && number <= parts[1]);
    }
    return false;
  });
  const sequenceProgress =
    sequence.length > 0 && sequenceIndex >= 0
      ? (sequenceIndex + 1) / sequence.length
      : 0;
  const verticalSequence =
    navMode === "vertical"
      ? (VERSE_SEQUENCES[verse.chapter] ?? []).map(
          (id) => `${verse.chapter}-${id}`
        )
      : [];
  const activeIndex = verticalSequence.indexOf(verse.id);
  const verticalIds =
    activeIndex > 0 ? verticalSequence.slice(activeIndex) : verticalSequence;

  const navigate = (target: string) => {
    router.replace(ROUTES.verse(`${verse.chapter}-${target}`));
  };

  const onSwipeStart = (event: GestureResponderEvent) => {
    if (navMode !== "horizontal") return;
    const touch = event.nativeEvent.touches[0];
    if (!touch) return;
    swipeStart.current = { x: touch.pageX, y: touch.pageY };
  };

  const onSwipeEnd = (event: GestureResponderEvent) => {
    if (navMode !== "horizontal" || !swipeStart.current) return;
    const touch =
      event.nativeEvent.changedTouches[0] ?? event.nativeEvent.touches[0];
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!touch) return;
    const dx = start.x - touch.pageX;
    const dy = start.y - touch.pageY;
    // Let vertical scrolling win unless the gesture is clearly sideways.
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx > 0 && next) navigate(next);
    if (dx < 0 && previous) navigate(previous);
  };

  const markReadSilently = async (entry: Verse) => {
    if (markedVertical.current.has(entry.id)) return;
    markedVertical.current.add(entry.id);
    const result = await markVerseAsRead(entry.chapter, entry.verse_number);
    if (result?.dailyGoalJustCompleted) {
      setRibbonStreak(result.currentStreak);
      setShowDayRibbon(true);
    }
    if (result?.wasNewlyRead) {
      await markPathProgressForVerse(entry.id).catch(() => {});
    }
  };

  markReadRef.current = (entry) => {
    void markReadSilently(entry);
  };

  const currentSaved = savedIds.has(currentVerse.id);

  const renderTopBar = () => (
        <View
          style={[
            styles.topRow,
            {
              borderBottomColor: isGlass
                ? glassRuleHairline
                : colors.outline + "47",
            },
          ]}
        >
          <BackPill />
          <Text
            style={[
              styles.topRef,
              { color: colors.brandText, fontWeight: "700" },
            ]}
          >
            {t("common.chapterVerseShortN", {
              chapter: currentVerse.chapter,
              verse: currentVerse.verse_number,
            })}
          </Text>
          <View style={styles.topActions}>
            <PressableScale
              onPress={() => {
                haptics.light();
                setShareTarget(currentVerse);
              }}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel={t("verse.shareA11y")}
            >
              <Ionicons
                name="share-outline"
                size={22}
                color={colors.brandText}
                accessible={false}
              />
            </PressableScale>
            <PressableScale
              onPress={() => {
                haptics.light();
                setNoteSheetVerseId(currentVerse.id);
                setShowNoteSheet(true);
              }}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel={t("verse.addNote")}
            >
              <Ionicons
                name={noteText ? "create" : "create-outline"}
                size={22}
                color={colors.brandText}
                accessible={false}
              />
            </PressableScale>
            <PressableScale
              onPress={() => {
                haptics.light();
                void toggleSave(currentVerse);
              }}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel={currentSaved ? t("verse.saved") : t("verse.save")}
              accessibilityState={{ selected: currentSaved }}
            >
              <Ionicons
                name={currentSaved ? "bookmark" : "bookmark-outline"}
                size={22}
                color={colors.brandText}
                accessible={false}
              />
            </PressableScale>
          </View>
        </View>
  );

  return (
    <ScreenShell showTopBar={false}>
      {navMode === "vertical" ? (
        <View style={styles.verticalLayout}>
          <View style={styles.verticalTopBar}>{renderTopBar()}</View>
          <FlatList
            data={verticalIds}
            keyExtractor={(item) => item}
            style={styles.fill}
            contentContainerStyle={[
              styles.scroll,
              { paddingBottom: insets.bottom + SCREEN_BOTTOM_PADDING },
            ]}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const entry = getVerseById(item);
              if (!entry) return null;
              return (
                <VerseFolioBody
                  verse={entry}
                  vertical
                  defaultCommentaryOpen
                  onToggleSave={() => void toggleSave(entry)}
                />
              );
            }}
            viewabilityConfigCallbackPairs={viewabilityConfigCallbackPairs}
            initialNumToRender={2}
            maxToRenderPerBatch={2}
            windowSize={5}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + SCREEN_BOTTOM_PADDING },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View
            testID="verse-swipe-stage"
            onTouchStart={onSwipeStart}
            onTouchEnd={onSwipeEnd}
            onTouchCancel={() => {
              swipeStart.current = null;
            }}
          >
            {renderTopBar()}
            <VerseFolioBody
              verse={verse}
              onToggleSave={() => void toggleSave(verse)}
            />
        <View
          style={[
            styles.navSection,
            {
              borderTopColor: isGlass
                ? glassRuleStrong
                : colors.outline + "8C",
            },
          ]}
        >
          {sequence.length > 0 ? (
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 1,
                max: sequence.length,
                now: Math.max(1, sequenceIndex + 1),
              }}
              style={[
                styles.navProgressTrack,
                {
                  backgroundColor: isGlass
                    ? glassRuleHairline
                    : colors.outline + "47",
                },
              ]}
            >
              <View
                style={[
                  styles.navProgressFill,
                  {
                    backgroundColor: colors.brandText,
                    width: `${Math.round(sequenceProgress * 100)}%`,
                  },
                ]}
              />
            </View>
          ) : null}
          <View style={styles.navRow}>
            <PressableScale
              disabled={!previous}
              onPress={() => {
                if (!previous) return;
                haptics.light();
                navigate(previous);
              }}
              style={[
                styles.navButton,
                { borderColor: colors.outline + "55", opacity: previous ? 1 : 0.35 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={t("verse.previousA11y")}
            >
              <Ionicons
                name="chevron-back"
                size={16}
                color={colors.text}
                accessible={false}
              />
              <View style={styles.navButtonCopy}>
                <Text style={[styles.navButtonLabel, { color: colors.text }]}>
                  {t("verse.previous")}
                </Text>
                {previous ? (
                  <Text style={[styles.navButtonRef, { color: colors.textMuted }]}>
                    {verse.chapter}.{previous}
                  </Text>
                ) : null}
              </View>
            </PressableScale>
            <PressableScale
              onPress={() => void completeReading()}
              style={[styles.navButton, styles.navCurrent, { backgroundColor: colors.brandText }]}
              accessibilityRole="button"
              accessibilityState={{ selected: sealed }}
            >
              <Ionicons
                name={sealed ? "checkmark-circle" : "checkmark"}
                size={16}
                color={colors.onPrimary}
                accessible={false}
              />
              <Text style={[styles.navButtonLabel, { color: colors.onPrimary }]}>
                {sealed ? t("verse.readToday") : t("verse.completeToday")}
              </Text>
            </PressableScale>
            <PressableScale
              disabled={!next}
              onPress={() => {
                if (!next) return;
                haptics.light();
                navigate(next);
              }}
              style={[
                styles.navButton,
                { borderColor: colors.outline + "55", opacity: next ? 1 : 0.35 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={t("verse.nextA11y")}
            >
              <View style={styles.navButtonCopy}>
                <Text style={[styles.navButtonLabel, { color: colors.text }]}>
                  {t("verse.next")}
                </Text>
                {next ? (
                  <Text style={[styles.navButtonRef, { color: colors.textMuted }]}>
                    {verse.chapter}.{next}
                  </Text>
                ) : null}
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={colors.text}
                accessible={false}
              />
            </PressableScale>
          </View>
        </View>
          </View>
        </ScrollView>
      )}

      <ShareCardView
        ref={shareCardRef}
        title={t("verse.chapterCaption", {
          chapter: (shareTarget ?? currentVerse).chapter,
        })}
        subtitle={t("verse.verseCaption", {
          verse: (shareTarget ?? currentVerse).verse_number,
        })}
        sloka={
          shareTarget
            ? getVerseSloka(shareTarget, language)
            : currentLocale.sloka
        }
        meaning={
          shareTarget
            ? getVerseMeaning(shareTarget, language)
            : currentLocale.meaning
        }
        link={SHARE_URLS.verse((shareTarget ?? currentVerse).id)}
      />

      <DayCompleteRibbon
        visible={showDayRibbon}
        streakDays={ribbonStreak}
        onHidden={() => setShowDayRibbon(false)}
      />
      <CelebrationModal
        visible={showCelebration}
        chapterNumber={verse.chapter}
        onClose={() => {
          setShowCelebration(false);
          if (!pendingMilestone) return;
          setPendingMilestone(null);
          setTimeout(() => setShowMilestone(true), 400);
        }}
      />
      <MilestoneModal
        visible={showMilestone}
        days={milestoneDays}
        onClose={() => {
          if (milestoneDays) markMilestoneSeen(milestoneDays).catch(() => {});
          setShowMilestone(false);
        }}
      />

      {saveToast
        ? (() => {
            const toastVerse = getVerseById(saveToast.verseId);
            if (!toastVerse) return null;
            return (
              <SavedToast
                key={`${saveToast.verseId}-${saveToast.saved ? "saved" : "unsaved"}`}
                message={t(
                  saveToast.saved
                    ? "verse.savedToast"
                    : "verse.unsavedToast"
                )}
                actionLabel={t(
                  saveToast.saved ? "verse.unsave" : "common.save"
                )}
                bottomInset={insets.bottom}
                onAction={() => void toggleSave(toastVerse)}
              />
            );
          })()
        : null}

      <ReflectionSheet
        visible={showNoteSheet}
        reference={`${currentVerse.chapter}.${currentVerse.verse_number}`}
        value={noteText}
        onChangeText={changeNote}
        onClose={closeNote}
        onSave={closeNote}
        saveLabel={t("common.done")}
        hint={t("verse.reflectionHint")}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  verticalLayout: {
    flex: 1,
  },
  verticalTopBar: {
    paddingHorizontal: 14,
    paddingTop: 4,
  },
  scroll: {
    paddingHorizontal: 14,
  },
  notFound: {
    padding: 24,
    gap: 16,
  },
  notFoundText: {
    fontSize: 16,
    lineHeight: 26,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
    gap: 6,
  },
  topRef: {
    flex: 1,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "700",
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  verticalList: {
    paddingTop: 4,
    paddingBottom: 8,
  },
  navSection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  navProgressTrack: {
    height: 3,
    borderRadius: 999,
    overflow: "hidden",
    marginBottom: 10,
  },
  navProgressFill: {
    height: "100%",
    borderRadius: 999,
  },
  navRow: {
    flexDirection: "row",
    gap: 8,
  },
  navButton: {
    flex: 1,
    minHeight: 50,
    borderWidth: 1,
    borderRadius: Radius.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 4,
  },
  navCurrent: {
    flex: 1.2,
    paddingHorizontal: 2,
    borderColor: "transparent",
  },
  navButtonCopy: {
    alignItems: "center",
    justifyContent: "center",
  },
  navButtonLabel: {
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  navButtonRef: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 1,
  },
});

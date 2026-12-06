import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type GestureResponderEvent,
  type ViewInstance,
} from "react-native";
import { Text } from "react-native-paper";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { ScreenShell, SCREEN_BOTTOM_PADDING } from "@/components/layout/ScreenShell";
import { useAppTheme } from "@/hooks/useAppTheme";
import { glassRuleHairline, glassRuleStrong, uiBold } from "@/theme/design-tokens";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTranslation } from "@/hooks/useTranslation";
import { useAudioQueue } from "@/context/audio-queue-context";
import { useVerseNavMode } from "@/hooks/useVerseNavMode";
import { haptics } from "@/lib/haptics";
import { getDisplayFont } from "@/lib/display-font";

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
  const { language, uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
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
    // Full folios are often taller than the viewport; 40% is unreachable.
    itemVisiblePercentThreshold: 10,
    minimumViewTime: 500,
  }).current;

  const [isSaved, setIsSaved] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [noteText, setNoteText] = useState("");
  const [showNoteSheet, setShowNoteSheet] = useState(false);
  const [showDayRibbon, setShowDayRibbon] = useState(false);
  const [ribbonStreak, setRibbonStreak] = useState(0);
  const [showCelebration, setShowCelebration] = useState(false);
  const [milestoneDays, setMilestoneDays] = useState<StreakMilestone | null>(null);
  const [showMilestone, setShowMilestone] = useState(false);
  const [pendingMilestone, setPendingMilestone] = useState<StreakMilestone | null>(null);
  const [shareTarget, setShareTarget] = useState(false);
  const shareCardRef = useRef<ViewInstance | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const locale = useMemo(() => {
    if (!verse) return null;
    return {
      sloka: getVerseSloka(verse, language),
      meaning: getVerseMeaning(verse, language),
      commentary: getVerseCommentary(verse, language),
    };
  }, [language, verse]);

  const sealed = verse
    ? isVerseRead(verse.chapter, verse.verse_number)
    : false;
  useEffect(() => {
    if (!verse) return;
    setLastReadVerse(verse.id).catch(() => {});
    prepareVerse(verse.id);
    getVerseNote(verse.id)
      .then((note) => setNoteText(note?.text ?? ""))
      .catch(() => {});
  }, [prepareVerse, setLastReadVerse, verse]);

  useEffect(() => {
    // There is no global mini player any more; leaving the folio stops audio.
    return () => {
      stop();
    };
  }, [stop]);

  useEffect(() => {
    if (!verse) return;
    let active = true;
    AsyncStorage.getItem(STORAGE_KEYS.SAVED_VERSES)
      .then((raw) => {
        if (!active) return;
        const saved = raw ? (JSON.parse(raw) as { id: string }[]) : [];
        setIsSaved(saved.some((item) => item.id === verse.id));
        setSavedIds(new Set(saved.map((item) => item.id)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [verse]);

  useEffect(() => {
    if (!shareTarget || !shareCardRef.current || !verse) return;
    const frame = requestAnimationFrame(() => {
      void shareVerseCard(
        shareCardRef,
        verse.id,
        t("share.caption", {
          app: getAppTitle(language),
          chapter: verse.chapter,
          verse: verse.verse_number,
        }),
        language
      ).finally(() => setShareTarget(false));
    });
    return () => cancelAnimationFrame(frame);
  }, [language, shareTarget, t, verse]);

  const toggleSave = useCallback(async () => {
    if (!verse || !locale) return;
    haptics.light();
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_VERSES);
      const saved = raw ? (JSON.parse(raw) as { id: string }[]) : [];
      if (saved.some((item) => item.id === verse.id)) {
        await AsyncStorage.setItem(
          STORAGE_KEYS.SAVED_VERSES,
          JSON.stringify(saved.filter((item) => item.id !== verse.id))
        );
        setIsSaved(false);
        setSavedIds(new Set(saved.filter((item) => item.id !== verse.id).map((item) => item.id)));
      } else {
        await AsyncStorage.setItem(
          STORAGE_KEYS.SAVED_VERSES,
          JSON.stringify([
            {
              id: verse.id,
              chapter: verse.chapter,
              verse_number: verse.verse_number,
              sloka: locale.sloka,
              meaning: locale.meaning,
              commentary: locale.commentary,
            },
            ...saved,
          ])
        );
        setIsSaved(true);
        setSavedIds(new Set([...saved.map((item) => item.id), verse.id]));
      }
    } catch {
      // Saving is a convenience; a failed write must not block reading.
    }
  }, [locale, verse]);

  const changeNote = useCallback(
    (text: string) => {
      setNoteText(text);
      if (!verse) return;
      if (noteTimer.current) clearTimeout(noteTimer.current);
      noteTimer.current = setTimeout(() => {
        noteTimer.current = null;
        setVerseNote(verse.id, text).catch(() => {});
      }, 500);
    },
    [verse]
  );

  const closeNote = useCallback(() => {
    if (noteTimer.current) clearTimeout(noteTimer.current);
    if (verse) setVerseNote(verse.id, noteText).catch(() => {});
    setShowNoteSheet(false);
  }, [noteText, verse]);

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
      <ScreenShell>
        <View style={styles.notFound}>
          <Text style={{ color: colors.text }}>{t("verse.notFound")}</Text>
        </View>
      </ScreenShell>
    );
  }

  const previous = adjacentVerse(verse.chapter, verse.verse_number, -1);
  const next = adjacentVerse(verse.chapter, verse.verse_number, 1);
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
          <Pressable
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace(ROUTES.home)
            }
            style={[
            styles.back,
            {
              borderColor: isGlass
                ? glassRuleStrong
                : colors.outline + "55",
            },
          ]}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={[styles.backText, { color: colors.text }]}>
              ← {t("common.back")}
            </Text>
          </Pressable>
          <Text
            style={[
              styles.topRef,
              { color: colors.brandText, fontFamily: getDisplayFont(uiLanguage, "bold") },
            ]}
          >
            {t("common.chapterVerseShortN", {
              chapter: verse.chapter,
              verse: verse.verse_number,
            })}
          </Text>
          <View style={styles.topActions}>
            <Pressable
              onPress={toggleSave}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? t("verse.saved") : t("verse.save")}
            >
              <Ionicons
                name={isSaved ? "bookmark" : "bookmark-outline"}
                size={22}
                color={colors.brandText}
              />
            </Pressable>
            <Pressable
              onPress={() => {
                haptics.light();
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
              />
            </Pressable>
            <Pressable
              onPress={() => {
                haptics.light();
                setShareTarget(true);
              }}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel={t("verse.shareA11y")}
            >
              <Ionicons name="share-outline" size={22} color={colors.brandText} />
            </Pressable>
          </View>
        </View>
  );

  return (
    <ScreenShell>
      {navMode === "vertical" ? (
        <FlatList
          data={verticalIds}
          keyExtractor={(item) => item}
          style={styles.fill}
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={renderTopBar}
          renderItem={({ item }) => {
            const entry = getVerseById(item);
            if (!entry) return null;
            return (
              <VerseFolioBody
                verse={entry}
                saved={savedIds.has(item)}
                vertical
                defaultCommentaryOpen
              />
            );
          }}
          onViewableItemsChanged={markReadFromViewRef}
          viewabilityConfig={viewabilityConfig}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={5}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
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
            <VerseFolioBody verse={verse} saved={isSaved} />
        <View
          style={[
            styles.navRow,
            {
              borderTopColor: isGlass
                ? glassRuleStrong
                : colors.outline + "8C",
            },
          ]}
        >
          <Pressable
            disabled={!previous}
            onPress={() => previous && navigate(previous)}
            style={[
              styles.navButton,
              { borderColor: colors.outline + "47", opacity: previous ? 1 : 0.35 },
            ]}
            accessibilityRole="button"
          >
            <Text style={[styles.navText, { color: colors.text }]}>
              ◀ {t("verse.previous")}
              {previous ? ` (${verse.chapter}-${previous})` : ""}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => completeReading()}
            style={[styles.navButton, styles.navCurrent, { backgroundColor: colors.brandText }]}
            accessibilityRole="button"
          >
            <Text style={[styles.navText, { color: colors.onPrimary }]}>
              ✓ {sealed ? t("verse.readToday") : t("verse.completeToday")}
            </Text>
          </Pressable>
          <Pressable
            disabled={!next}
            onPress={() => next && navigate(next)}
            style={[
              styles.navButton,
              { borderColor: colors.outline + "47", opacity: next ? 1 : 0.35 },
            ]}
            accessibilityRole="button"
          >
            <Text style={[styles.navText, { color: colors.text }]}>
              {t("verse.next")}
              {next ? ` (${verse.chapter}-${next})` : ""} ▶
            </Text>
          </Pressable>
        </View>
          </View>
        </ScrollView>
      )}

      <ShareCardView
        ref={shareCardRef}
        title={t("verse.chapterCaption", { chapter: verse.chapter })}
        subtitle={t("verse.verseCaption", { verse: verse.verse_number })}
        sloka={locale.sloka}
        meaning={locale.meaning}
        link={SHARE_URLS.verse(verse.id)}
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

      <Modal
        visible={showNoteSheet}
        transparent
        animationType="slide"
        onRequestClose={closeNote}
      >
        <KeyboardAvoidingView
          style={styles.noteBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeNote}
            accessibilityLabel={t("common.close")}
          />
          <View
            style={[
              styles.noteSheet,
              isGlass && styles.glassNoteSheet,
              { backgroundColor: isGlass ? "#F4F3EC" : colors.raised },
            ]}
          >
            <View style={styles.noteTop}>
              <View>
                <Text style={[styles.noteKicker, { color: colors.brandText }]}>
                  {t("saved.marginalia", { ref: `${verse.chapter}.${verse.verse_number}` })}
                </Text>
                <Text
                  style={[
                    styles.noteTitle,
                    { color: colors.text, fontFamily: getDisplayFont(uiLanguage, "bold") },
                  ]}
                >
                  {t("saved.personalReflection")}
                </Text>
              </View>
              <Pressable
                onPress={closeNote}
                style={[
                  styles.done,
                  {
                    borderColor: isGlass
                      ? "rgba(255,255,255,0.9)"
                      : colors.outline + "55",
                  },
                ]}
                accessibilityRole="button"
              >
                <Text style={{ color: colors.text, fontSize: 11, ...uiBold }}>
                  {t("common.done")} ✓
                </Text>
              </Pressable>
            </View>
            <TextInput
              value={noteText}
              onChangeText={changeNote}
              multiline
              autoFocus
              placeholder={t("verse.reflectionPlaceholder")}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.noteInput,
                {
                  color: colors.text,
                  borderColor: isGlass
                    ? "rgba(255,255,255,0.8)"
                    : colors.outline + "8C",
                  backgroundColor: isGlass
                    ? "rgba(255,255,255,0.3)"
                    : colors.background,
                },
              ]}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 14,
    paddingBottom: SCREEN_BOTTOM_PADDING + 8,
  },
  notFound: {
    padding: 24,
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
  back: {
    minHeight: 32,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 5,
    justifyContent: "center",
  },
  backText: {
    fontSize: 11,
    ...uiBold,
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
  navRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  navButton: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  navCurrent: {
    borderColor: "transparent",
  },
  navText: {
    fontSize: 11,
    ...uiBold,
    textAlign: "center",
  },
  noteBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  noteSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  glassNoteSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    shadowColor: "#46371E",
    shadowOffset: { width: 0, height: -18 },
    shadowOpacity: 0.16,
    shadowRadius: 44,
    elevation: 16,
  },
  noteTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 12,
  },
  noteKicker: {
    fontSize: 11,
    fontWeight: "700",
  },
  noteTitle: {
    fontSize: 21,
    fontWeight: "700",
    marginTop: 2,
  },
  done: {
    minHeight: 30,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  noteInput: {
    minHeight: 116,
    maxHeight: 220,
    borderWidth: 1,
    padding: 12,
    fontFamily: "Literata_400Regular",
    fontSize: 14,
    lineHeight: 22,
    textAlignVertical: "top",
  },
});

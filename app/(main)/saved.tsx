import { useCallback, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { Text } from "@/components/ui/AppText";
import { useFocusEffect, useRouter } from "expo-router";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  ScreenShell,
  TAB_SCREEN_BOTTOM_PADDING,
} from "@/components/layout/ScreenShell";
import { ReflectionSheet } from "@/components/verse/ReflectionSheet";
import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import {
  GlassTokens,
  Radius,
  Spacing,
  Type,
  uiBold,
} from "@/theme/design-tokens";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { ROUTES } from "@/constants/routes";
import { getVerseById } from "@/data/verses/verse-catalog";
import { getVerseMeaning, getVerseSloka } from "@/lib/verse-content";
import { getAllVerseNotes, setVerseNote } from "@/lib/verse-notes";
import { getVerseForDate } from "@/lib/daily-verse";
import type { ContentLanguage } from "@/constants/languages";
import type { VerseNotes } from "@/types";

const CHARIOT = require("../../assets/images/saved-chariot-lineart.png");
const CHARIOT_WHEEL = require("../../assets/images/chariot-wheel.png");
const WHEEL_SIZE = 116;
const WHEEL_START_OFFSET = 36;

type SavedVerse = {
  id: string;
  chapter: number;
  verse_number: string;
  sloka?: string;
  teluguSloka?: string;
  meaning?: string;
};

type Entry = SavedVerse & { note?: string };


const SWIPE_ACTION_WIDTH = 92;
const SWIPE_ACTION_GAP = 8;
const SWIPE_ACTION_SURFACE_WIDTH = SWIPE_ACTION_WIDTH - SWIPE_ACTION_GAP;
const SWIPE_ACTION_VERTICAL_INSET = 6;

function SwipeAction({
  side,
  translation,
  color,
  label,
  accessibilityLabel,
  onPress,
}: {
  side: "left" | "right";
  translation: SharedValue<number>;
  color: string;
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  // Reveal the red surface only as the card moves, leaving a small gap so the
  // card's rounded edge stays visible instead of merging into a straight edge.
  const surfaceStyle = useAnimatedStyle(() => {
    const width = Math.max(
      0,
      Math.min(
        SWIPE_ACTION_SURFACE_WIDTH,
        Math.abs(translation.get()) - SWIPE_ACTION_GAP
      )
    );
    return { width, opacity: width > 0.01 ? 1 : 0 };
  });
  const contentStyle = useAnimatedStyle(() => {
    const width = Math.max(
      0,
      Math.min(
        SWIPE_ACTION_SURFACE_WIDTH,
        Math.abs(translation.get()) - SWIPE_ACTION_GAP
      )
    );
    const fadeStart = 40;
    return {
      opacity:
        width <= fadeStart
          ? 0
          : Math.min(1, (width - fadeStart) / 24),
    };
  });

  return (
    <Animated.View
      style={[
        styles.swipeAction,
        side === "left" ? styles.swipeActionLeft : styles.swipeActionRight,
      ]}
    >
      <Animated.View
        style={[
          styles.swipeActionSurface,
          side === "left"
            ? styles.swipeActionSurfaceLeft
            : styles.swipeActionSurfaceRight,
          { backgroundColor: color },
          surfaceStyle,
        ]}
      >
        <Animated.View style={[styles.swipeActionContent, contentStyle]}>
          <Pressable
            onPress={onPress}
            style={styles.swipeActionPress}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
          >
            <Ionicons
              name="trash-outline"
              size={20}
              color="#FFFFFF"
              accessible={false}
            />
            <Text style={styles.swipeActionText}>{label}</Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

function SavedRow({
  entry,
  language,
  onEdit,
  onOpen,
  onRemoved,
}: {
  entry: Entry;
  language: ContentLanguage;
  onEdit: () => void;
  onOpen: () => void;
  onRemoved: (id: string) => void;
}) {
  const { colors, isGlass } = useAppTheme();
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const translateX = useSharedValue(0);
  const unsavedOpacity = useSharedValue(0);
  const wheelBaseTranslateX = useSharedValue(0);
  const wheelTranslateX = useSharedValue(0);
  const wheelRotate = useSharedValue(0);
  const wheelScale = useSharedValue(0.62);
  const wheelOpacity = useSharedValue(0);
  const [removing, setRemoving] = useState(false);

  const verse = getVerseById(entry.id);
  const sloka = verse
    ? getVerseSloka(verse, language)
    : (entry.sloka ?? entry.teluguSloka ?? "");
  const meaning = verse
    ? getVerseMeaning(verse, language)
    : (entry.meaning ?? "");
  const note = entry.note;

  const startRemove = (side: "left" | "right") => {
    if (removing) return;
    setRemoving(true);
    haptics.medium();
    unsavedOpacity.set(withTiming(1, { duration: 120 }));
    const direction = side === "left" ? 1 : -1;
    const target = direction * (windowWidth + 48);
    translateX.set(
      withTiming(target, {
        duration: 360,
        easing: Easing.out(Easing.cubic),
      })
    );
    wheelOpacity.set(withTiming(1, { duration: 140 }));
    wheelScale.set(
      withTiming(1, { duration: 200, easing: Easing.out(Easing.back(1.4)) })
    );
    const start = -direction * WHEEL_START_OFFSET;
    wheelBaseTranslateX.set(start);
    const travel = direction * (windowWidth / 2 + WHEEL_SIZE + 24);
    const radius = WHEEL_SIZE / 2;
    const spin =
      (Math.abs(travel - start) / radius) * (180 / Math.PI) * direction;
    wheelRotate.set(
      withTiming(spin, {
        duration: 720,
        easing: Easing.in(Easing.cubic),
      })
    );
    wheelTranslateX.set(
      withTiming(
        travel,
        { duration: 720, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) scheduleOnRN(onRemoved, entry.id);
        }
      )
    );
  };

  const exitStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));
  const unsavedStyle = useAnimatedStyle(() => ({
    opacity: unsavedOpacity.get(),
  }));
  const wheelStyle = useAnimatedStyle(() => ({
    opacity: wheelOpacity.get(),
    transform: [
      { translateX: wheelBaseTranslateX.get() + wheelTranslateX.get() },
      { rotate: `${wheelRotate.get()}deg` },
      { scale: wheelScale.get() },
    ],
  }));

  const renderAction = (
    side: "left" | "right",
    translation: SharedValue<number>
  ) => (
    <SwipeAction
      side={side}
      translation={translation}
      color={colors.danger}
      label={t("saved.removeAction")}
      accessibilityLabel={`${t("saved.removeAction")} — ${t("common.chapterVerseN", {
        chapter: entry.chapter,
        verse: entry.verse_number,
      })}`}
      onPress={() => startRemove(side)}
    />
  );

  return (
    <View style={styles.swipeContainer}>
      <Animated.View
        pointerEvents="none"
        style={[styles.unsavedBg, unsavedStyle]}
      >
        <Ionicons
          name="bookmark-outline"
          size={20}
          color={colors.brandText}
          accessible={false}
        />
        <Text style={[styles.unsavedText, { color: colors.brandText }]}>
          {t("saved.unsaved")}
        </Text>
      </Animated.View>
      <Animated.View style={exitStyle}>
        <ReanimatedSwipeable
          friction={1}
          leftThreshold={64}
          rightThreshold={64}
          overshootLeft={false}
          overshootRight={false}
          containerStyle={styles.swipeable}
          renderLeftActions={(_, translation) =>
            renderAction("left", translation)
          }
          renderRightActions={(_, translation) =>
            renderAction("right", translation)
          }
        >
          <View
            style={[
              styles.entry,
              {
                backgroundColor: isGlass ? colors.background : "#171614",
                borderColor: isGlass
                  ? GlassTokens.border
                  : colors.outline + "47",
              },
            ]}
          >
            <View style={styles.entryTop}>
              <Text
                style={[
                  styles.ref,
                  { color: colors.brandText, fontWeight: "700" },
                ]}
              >
                {t("common.chapterVerseN", {
                  chapter: entry.chapter,
                  verse: entry.verse_number,
                })}
              </Text>
              <View style={styles.entryActions}>
                <PressableScale
                  onPress={onEdit}
                  style={[
                    styles.editButton,
                    { borderColor: colors.outline + "55" },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={t("saved.editReflection")}
                >
                  <Ionicons
                    name="create-outline"
                    size={18}
                    color={colors.brandText}
                    accessible={false}
                  />
                </PressableScale>
                <PressableScale
                  onPress={onOpen}
                  style={[
                    styles.openButton,
                    { borderColor: colors.outline + "55" },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={t("saved.openA11y", {
                    chapter: entry.chapter,
                    verse: entry.verse_number,
                  })}
                >
                  <Text style={[styles.openText, { color: colors.text }]}>
                    {t("saved.openShort")}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={15}
                    color={colors.brandText}
                    accessible={false}
                  />
                </PressableScale>
              </View>
            </View>

            <Text
              style={[
                styles.sloka,
                {
                  color: colors.text,
                  fontStyle: language === "en" ? "italic" : "normal",
                },
              ]}
            >
              {sloka}
            </Text>
            <Text style={[styles.meaning, { color: colors.text }]}>
              {meaning}
            </Text>

            {note ? (
              <View style={[styles.note, { borderLeftColor: colors.brandText }]}>
                <View style={styles.noteLabel}>
                  <Ionicons
                    name="create-outline"
                    size={14}
                    color={colors.brandText}
                    accessible={false}
                  />
                  <Text style={[styles.noteLabelText, { color: colors.brandText }]}>
                    {t("saved.personalReflection")}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.noteText,
                    {
                      color: colors.text,
                      fontStyle: language === "en" ? "italic" : "normal",
                    },
                  ]}
                >
                  “{note}”
                </Text>
              </View>
            ) : null}
          </View>
        </ReanimatedSwipeable>
      </Animated.View>
      <View pointerEvents="none" style={styles.wheelWrap}>
        <Animated.Image
          source={CHARIOT_WHEEL}
          style={[styles.wheel, wheelStyle]}
          resizeMode="contain"
          accessible={false}
        />
      </View>
    </View>
  );
}

export default function SavedScreen() {
  const { colors } = useAppTheme();
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [notes, setNotes] = useState<VerseNotes>({});
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [draft, setDraft] = useState("");

  const load = useCallback(async () => {
    let saved: SavedVerse[] = [];
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_VERSES);
      saved = raw ? (JSON.parse(raw) as SavedVerse[]) : [];
    } catch {
      saved = [];
    }
    const storedNotes = await getAllVerseNotes();
    setNotes(storedNotes);
    const seen = new Set(saved.map((item) => item.id));
    const noteOnly = Object.entries(storedNotes)
      .filter(([id]) => !seen.has(id))
      .map(([id, note]) => {
        const verse = getVerseById(id);
        return {
          id,
          chapter: verse?.chapter ?? Number(id.split("-")[0]),
          verse_number: verse?.verse_number ?? id.split("-").slice(1).join("-"),
          note: note.text,
        };
      });
    setEntries([
      ...saved.map((item) => ({ ...item, note: storedNotes[item.id]?.text })),
      ...noteOnly,
    ]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => {});
    }, [load])
  );

  const openEdit = (entry: Entry) => {
    haptics.light();
    setEditing({ id: entry.id, text: notes[entry.id]?.text ?? entry.note ?? "" });
    setDraft(notes[entry.id]?.text ?? entry.note ?? "");
  };

  const saveNote = async () => {
    if (!editing) return;
    await setVerseNote(editing.id, draft);
    setEditing(null);
    await load();
  };

  const removeEntry = async (id: string) => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_VERSES);
      const saved = raw ? (JSON.parse(raw) as SavedVerse[]) : [];
      await AsyncStorage.setItem(
        STORAGE_KEYS.SAVED_VERSES,
        JSON.stringify(saved.filter((item) => item.id !== id))
      );
      await setVerseNote(id, "");
    } catch {}
    haptics.success();
    await load();
  };

  const today = getVerseForDate(new Date(), language);

  return (
    <ScreenShell>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Image
            source={CHARIOT}
            style={[styles.headerSilhouette, { tintColor: colors.primary }]}
            resizeMode="contain"
            accessible={false}
          />
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              { color: colors.text, fontWeight: "700" },
            ]}
          >
            {t("saved.eyebrow")}
          </Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            {t("saved.subtitle")}
          </Text>
        </View>

        {entries.length === 0 ? (
          <View style={styles.empty}>
            <Image
              source={CHARIOT}
              style={[styles.chariot, { tintColor: colors.primary }]}
              resizeMode="contain"
              accessible={false}
            />
            <Text
              style={[
                styles.emptyTitle,
                { color: colors.text, fontWeight: "700" },
              ]}
            >
              {t("saved.emptyTitle")}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
              {t("saved.emptySubtitle")}
            </Text>
            <PressableScale
              onPress={() => {
                if (today) {
                  haptics.medium();
                  router.push(ROUTES.verse(today.id));
                }
              }}
              style={[styles.emptyCta, { backgroundColor: colors.brandText }]}
              accessibilityRole="button"
            >
              <Text style={[styles.emptyCtaText, { color: colors.onPrimary }]}>
                {t("saved.readTodaysVerse")}
              </Text>
              <Ionicons
                name="arrow-forward"
                size={18}
                color={colors.onPrimary}
                accessible={false}
              />
            </PressableScale>
          </View>
        ) : (
          <View style={styles.list}>
            {entries.map((entry) => (
              <SavedRow
                key={entry.id}
                entry={entry}
                language={language}
                onEdit={() => openEdit(entry)}
                onOpen={() => {
                  haptics.light();
                  router.push(ROUTES.verse(entry.id));
                }}
                onRemoved={removeEntry}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <ReflectionSheet
        visible={editing !== null}
        reference={editing ? editing.id.replace("-", ".") : ""}
        value={draft}
        onChangeText={setDraft}
        onClose={() => setEditing(null)}
        onSave={() => void saveNote()}
        saveLabel={t("common.save")}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 10,
    paddingBottom: TAB_SCREEN_BOTTOM_PADDING,
  },
  header: {
    paddingTop: 12,
    position: "relative",
  },
  headerSilhouette: {
    position: "absolute",
    top: 36,
    right: -14,
    width: 128,
    height: 99,
    opacity: 0.31,
  },
  title: {
    ...Type.title,
    marginTop: 4,
  },
  sub: {
    ...Type.bodySm,
    marginTop: 4,
    marginBottom: 16,
  },
  empty: {
    paddingTop: 40,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: Spacing.sm,
  },
  chariot: {
    width: 176,
    height: 136,
    opacity: 0.66,
    marginBottom: Spacing.xs,
  },
  emptyTitle: {
    ...Type.heading,
    fontSize: 22,
    lineHeight: 28,
    textAlign: "center",
  },
  emptySubtitle: {
    ...Type.bodySm,
    textAlign: "center",
    maxWidth: 300,
  },
  emptyCta: {
    width: "100%",
    minHeight: 48,
    borderRadius: Radius.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: Spacing.xs,
  },
  emptyCtaText: {
    fontSize: 16,
    fontWeight: "700",
  },
  list: {
    flexDirection: "column",
  },
  swipeContainer: {
    marginBottom: 12,
    borderRadius: Radius.md,
  },
  unsavedBg: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: Radius.md,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    paddingBottom: 24,
    gap: 8,
  },
  unsavedText: {
    fontSize: 14,
    fontWeight: "700",
  },
  swipeable: {
    borderRadius: Radius.md,
  },
  wheelWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 3,
  },
  wheel: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
  },
  entry: {
    padding: 14,
    borderWidth: 1,
    borderRadius: Radius.md,
  },
  swipeAction: {
    width: SWIPE_ACTION_WIDTH,
  },
  swipeActionLeft: {
    alignItems: "flex-start",
  },
  swipeActionRight: {
    alignItems: "flex-end",
  },
  swipeActionSurface: {
    position: "absolute",
    top: SWIPE_ACTION_VERTICAL_INSET,
    bottom: SWIPE_ACTION_VERTICAL_INSET,
    borderRadius: Radius.md,
    overflow: "hidden",
  },
  swipeActionSurfaceLeft: {
    left: 0,
  },
  swipeActionSurfaceRight: {
    right: 0,
  },
  swipeActionContent: {
    flex: 1,
    width: SWIPE_ACTION_SURFACE_WIDTH,
  },
  swipeActionPress: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  swipeActionText: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "700",
  },
  entryTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
    gap: 8,
  },
  ref: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
  },
  entryActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  editButton: {
    width: 44,
    height: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  openButton: {
    height: 44,
    paddingHorizontal: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.full,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  openText: {
    fontSize: 12,
    ...uiBold,
  },
  sloka: {
    fontSize: 18,
    lineHeight: 28,
    marginTop: 2,
    marginBottom: 8,
  },
  meaning: {
    fontSize: 15.5,
    lineHeight: 25.5,
  },
  note: {
    marginTop: 10,
    paddingLeft: 12,
    borderLeftWidth: 2,
  },
  noteLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 3,
  },
  noteLabelText: {
    fontSize: 12,
    fontWeight: "700",
  },
  noteText: {
    fontSize: 14.5,
    lineHeight: 24,
  },
});

import { useCallback, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Text } from "react-native-paper";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { ScreenShell, SCREEN_BOTTOM_PADDING } from "@/components/layout/ScreenShell";
import { useAppTheme } from "@/hooks/useAppTheme";
import { glassRuleHairline, glassRuleStrong, uiBold } from "@/theme/design-tokens";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { getDisplayFont } from "@/lib/display-font";
import { getChapterDescription, getChapterTitle } from "@/lib/chapter-content";
import { getVerseMeaning } from "@/lib/verse-content";
import { getChapterById } from "@/data/chapters/chapter-details";
import { CHAPTER_IMAGES } from "@/constants/chapter-images";
import { ROUTES } from "@/constants/routes";
import { getRouteParam } from "@/lib/route-params";
import { CHAPTER_VERSE_COUNTS } from "@/constants/chapter-verse-counts";
import { getCoveredVerseCount } from "@/lib/verse-progress";
import { pickTargetVerse } from "@/lib/chapter-target";
import { getReadingFont } from "@/lib/reading-font";
import { normalizeProse } from "@/lib/prose";

const CHARIOT = require("../../assets/images/journey-chariot.png");

export default function ChapterDetailScreen() {
  const { chapterId } = useLocalSearchParams<{ chapterId: string }>();
  const { colors, isGlass } = useAppTheme();
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const chapter = getChapterById(getRouteParam(chapterId));
  const [expanded, setExpanded] = useState(false);

  const {
    isVerseRead,
    getLastVerseForChapter,
    isChapterComplete,
  } = useReadingProgress();

  const chapterTitle = chapter ? getChapterTitle(chapter.id, language) : "";
  const description = chapter
    ? normalizeProse(getChapterDescription(chapter, language))
    : "";

  const total = chapter
    ? CHAPTER_VERSE_COUNTS[chapter.id] ?? chapter.verses.length
    : 0;
  const readCount = useMemo(() => {
    if (!chapter) return 0;
    const readKeys = chapter.verses
      .filter((verse) => isVerseRead(chapter.id, verse.verse_number))
      .map((verse) => `${chapter.id}-${verse.verse_number}`);
    return getCoveredVerseCount(chapter.id, readKeys, total);
  }, [chapter, isVerseRead, total]);
  const progress = total > 0 ? Math.round((readCount / total) * 100) : 0;
  const complete = chapter ? isChapterComplete(chapter.id) : false;

  const resumeVerseId = chapter ? getLastVerseForChapter(chapter.id) : null;
  const targetVerse = useMemo(
    () =>
      chapter
        ? pickTargetVerse(
            chapter.id,
            chapter.verses,
            resumeVerseId,
            (verseNumber) => isVerseRead(chapter.id, verseNumber)
          )
        : null,
    [chapter, isVerseRead, resumeVerseId]
  );

  const openTarget = useCallback(() => {
    if (!chapter || !targetVerse) return;
    haptics.light();
    router.push(ROUTES.verse(`${chapter.id}-${targetVerse.verse_number}`));
  }, [chapter, router, targetVerse]);

  if (!chapter) {
    return (
      <ScreenShell>
        <View style={styles.notFound}>
          <Text style={{ color: colors.text }}>{t("chapter.notFound")}</Text>
        </View>
      </ScreenShell>
    );
  }

  const hero = CHAPTER_IMAGES[chapter.id];

  return (
    <ScreenShell>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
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
          <Text style={[styles.backText, { color: colors.text }]}>← {t("common.back")}</Text>
        </Pressable>

        <View style={styles.heroBleed}>
          <Image source={hero} style={styles.heroImage} resizeMode="cover" />
          <LinearGradient
            colors={[colors.background, "transparent"]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={[styles.heroFade, styles.heroFadeTop]}
            pointerEvents="none"
          />
          <LinearGradient
            colors={["transparent", colors.background]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={[styles.heroFade, styles.heroFadeBottom]}
            pointerEvents="none"
          />
        </View>

        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            { color: colors.text, fontFamily: getDisplayFont(language, "bold") },
          ]}
        >
          {chapter.id}. {chapterTitle}
        </Text>

        <Text
          numberOfLines={expanded ? undefined : 4}
          style={[
            styles.description,
            { color: colors.text, fontFamily: getReadingFont(language) },
          ]}
        >
          {description}
        </Text>

        <Pressable
          onPress={() => {
            haptics.selection();
            setExpanded((value) => !value);
          }}
          style={[
            styles.expand,
            {
              borderColor: isGlass
                ? glassRuleStrong
                : colors.outline + "55",
            },
          ]}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          aria-expanded={expanded}
        >
          <Text style={[styles.expandText, { color: colors.text }]}>
            {expanded ? t("chapter.showLess") : t("chapter.readFullContext")}{" "}
            {expanded ? "▲" : "▼"}
          </Text>
        </Pressable>

        {targetVerse ? (
          <>
            <Pressable
              onPress={openTarget}
              style={[styles.cta, { backgroundColor: colors.brandText }]}
              accessibilityRole="button"
            >
              <Text style={[styles.ctaText, { color: colors.onPrimary }]}>
                {t("chapter.openFolio", {
                  chapter: chapter.id,
                  verse: targetVerse.verse_number,
                })}
              </Text>
            </Pressable>
            <Text style={[styles.ctaHint, { color: colors.textMuted }]}>
              {t("chapter.flowHint", { chapter: chapter.id })}
            </Text>
          </>
        ) : null}

        <View
          style={[
            styles.progressCard,
            isGlass && styles.glassProgressCard,
            {
              backgroundColor: isGlass ? "transparent" : colors.surface,
              borderColor: isGlass
                ? "transparent"
                : colors.outline + "8C",
            },
          ]}
        >
          <View style={styles.progressTop}>
            <Text style={[styles.progressLabel, { color: colors.brandText }]}>
              {complete
                ? t("chapter.complete")
                : t("chapter.versesRead", { covered: readCount, total })}
            </Text>
            <Text style={[styles.progressLabel, { color: colors.brandText }]}>
              {progress}%
            </Text>
          </View>
          {progress > 0 ? (
            <View style={styles.chariotLane}>
              <Image
                source={CHARIOT}
                style={[
                  styles.chariot,
                  {
                    tintColor: colors.primary,
                    left: `${Math.max(6, Math.min(94, progress))}%`,
                    transform: [{ translateX: -21 }],
                  },
                ]}
                resizeMode="contain"
              />
            </View>
          ) : null}
          <View
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: progress }}
            style={[
              styles.track,
              {
                backgroundColor: isGlass
                  ? glassRuleHairline
                  : colors.outline + "47",
              },
            ]}
          >
            <View
              style={[
                styles.fill,
                { backgroundColor: colors.brandText, width: `${progress}%` },
              ]}
            />
          </View>
        </View>

        <View style={styles.list}>
          {chapter.verses.map((verse) => {
            const read = isVerseRead(
              chapter.id,
              verse.verse_number
            );
            const isNext =
              !read && targetVerse?.verse_number === verse.verse_number;
            return (
              <Pressable
                key={verse.verse_number}
                onPress={() =>
                  router.push(ROUTES.verse(`${chapter.id}-${verse.verse_number}`))
                }
                style={[
                  styles.verseRow,
                  {
                    borderBottomColor: isGlass
                      ? glassRuleHairline
                      : colors.outline + "47",
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${chapter.id}.${verse.verse_number}, ${
                  read
                    ? t("home.readToday")
                    : isNext
                      ? t("chapter.continue")
                      : t("chapter.openVerse")
                }`}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  style={[
                    styles.verseNumeral,
                    {
                      color: colors.brandText,
                      fontFamily: getDisplayFont(language, "semi"),
                    },
                  ]}
                >
                  {verse.verse_number}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[styles.versePreview, { color: colors.text }]}
                >
                  {getVerseMeaning(verse, language)}
                </Text>
                <View style={styles.verseAction}>
                  {read ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color={colors.success}
                    />
                  ) : isNext ? (
                    <Text
                      style={[styles.continueText, { color: colors.streakFlame }]}
                    >
                      {t("chapter.continue")}
                    </Text>
                  ) : (
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.brandText}
                    />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: SCREEN_BOTTOM_PADDING,
  },
  notFound: {
    padding: 24,
  },
  back: {
    alignSelf: "flex-start",
    minHeight: 32,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 5,
    justifyContent: "center",
    marginBottom: 8,
  },
  backText: {
    fontSize: 11,
    ...uiBold,
  },
  heroBleed: {
    height: 200,
    marginHorizontal: -22,
    marginTop: 6,
    marginBottom: 6,
    overflow: "hidden",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroFade: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 52,
  },
  heroFadeTop: {
    top: 0,
  },
  heroFadeBottom: {
    bottom: 0,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
  },
  description: {
    fontSize: 14.5,
    lineHeight: 24,
    marginTop: 6,
    marginBottom: 10,
  },
  expand: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 5,
    justifyContent: "center",
    marginBottom: 14,
  },
  expandText: {
    fontSize: 11,
    ...uiBold,
  },
  cta: {
    minHeight: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  ctaText: {
    fontFamily: "PlayfairDisplay_700Bold",
    fontSize: 14,
    fontWeight: "700",
  },
  ctaHint: {
    fontSize: 10,
    fontWeight: "700",
    marginBottom: 14,
    marginTop: 2,
  },
  progressCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  glassProgressCard: {
    borderWidth: 0,
    paddingHorizontal: 0,
    paddingVertical: 8,
  },
  progressTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  chariotLane: {
    position: "relative",
    height: 26,
    marginTop: 2,
  },
  chariot: {
    position: "absolute",
    width: 42,
    height: 26,
  },
  track: {
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 999,
  },
  list: {
    flexDirection: "column",
  },
  verseRow: {
    minHeight: 52,
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  verseNumeral: {
    width: 44,
    flexShrink: 0,
    fontSize: 14,
    fontWeight: "600",
    paddingTop: 2,
  },
  versePreview: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  continueText: {
    fontSize: 13.3,
    fontWeight: "700",
    paddingTop: 1,
  },
  verseAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
    paddingTop: 1,
  },
});

import { useCallback, useMemo, useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import {
  ScreenShell,
  TAB_SCREEN_BOTTOM_PADDING,
} from "@/components/layout/ScreenShell";
import SurpriseVerseModal from "@/components/modals/SurpriseVerseModal";
import { ContinueReadingCard } from "@/components/home/ContinueReadingCard";
import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import {
  GlassTokens,
  glassRuleHairline,
  uiBold,
} from "@/theme/design-tokens";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTodayKey } from "@/hooks/useTodayKey";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { getVerseForDate } from "@/lib/daily-verse";
import { getVerseSloka } from "@/lib/verse-content";
import { getVerseById } from "@/data/verses/verse-catalog";
import {
  CHAPTER_SUMMARIES,
  getChapterName,
} from "@/constants/chapter-summaries";
import { getChapterById } from "@/data/chapters/chapter-details";
import { ROUTES } from "@/constants/routes";
import { getCoveredVerseCount } from "@/lib/verse-progress";
import { CHAPTER_IMAGES } from "@/constants/chapter-images";

const LOTUS = require("../../assets/images/lotus-simple.png");
const CHAPTER_ROWS: (typeof CHAPTER_SUMMARIES)[] = [];
for (let index = 0; index < CHAPTER_SUMMARIES.length; index += 2) {
  CHAPTER_ROWS.push(CHAPTER_SUMMARIES.slice(index, index + 2));
}
const FILIGREE = require("../../assets/images/filigree-swirl.png");
const HOME_FRAME_CORNER = require("../../assets/images/home-frame-corner.png");
const HOME_FRAME_CENTER = require("../../assets/images/home-frame-center.png");
const SHUFFLE_ROUND = require("../../assets/images/shuffle-round.png");

export default function HomeScreen() {
  const { colors, isGlass, isDark } = useAppTheme();
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const todayKey = useTodayKey();
  const [showSurprise, setShowSurprise] = useState(false);

  const { isVerseRead } = useReadingProgress();

  const todayVerse = useMemo(() => {
    const daily = getVerseForDate(new Date(), language);
    return daily ? getVerseById(daily.id) ?? null : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, todayKey]);

  const sealedToday = todayVerse
    ? isVerseRead(todayVerse.chapter, todayVerse.verse_number)
    : false;

  const todayChapterName = useMemo(() => {
    if (!todayVerse) return "";
    const chapter = CHAPTER_SUMMARIES.find((c) => c.id === todayVerse.chapter);
    return chapter ? getChapterName(chapter, language) : "";
  }, [language, todayVerse]);

  const sloka = todayVerse ? getVerseSloka(todayVerse, language) : "";

  const handleSurpriseComplete = useCallback(
    (chapterId: number, verseId: string) => {
      setShowSurprise(false);
      router.push(ROUTES.verseFromChapter(chapterId, verseId));
    },
    [router]
  );

  return (
    <ScreenShell>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {todayVerse ? (
          <View
            style={[
              styles.leaf,
              isGlass ? styles.glassLeaf : styles.darkLeaf,
              !isGlass && { borderColor: colors.cardBorder },
            ]}
          >
            <View
              pointerEvents="none"
              style={[
                styles.frameOuter,
                {
                  borderColor: isDark
                    ? "rgba(230,183,74,0.34)"
                    : "rgba(184,134,11,0.34)",
                },
              ]}
            />
            <View
              pointerEvents="none"
              style={[
                styles.frameInner,
                {
                  borderColor: isDark
                    ? "rgba(230,183,74,0.24)"
                    : "rgba(184,134,11,0.24)",
                },
              ]}
            />
            <View pointerEvents="none" style={styles.frameCenterWrap}>
              <Image
                source={HOME_FRAME_CENTER}
                style={[
                  styles.frameCenter,
                  {
                    tintColor: colors.brandText,
                    opacity: isDark ? 0.55 : 0.7,
                  },
                ]}
                resizeMode="contain"
                accessible={false}
              />
            </View>
            <Image
              pointerEvents="none"
              source={HOME_FRAME_CORNER}
              style={[
                styles.decorCorner,
                styles.decorCornerTopLeft,
                {
                  tintColor: colors.brandText,
                  opacity: isDark ? 0.46 : 0.6,
                },
              ]}
              resizeMode="contain"
              accessible={false}
            />
            <Image
              pointerEvents="none"
              source={HOME_FRAME_CORNER}
              style={[
                styles.decorCorner,
                styles.decorCornerTopRight,
                {
                  tintColor: colors.brandText,
                  opacity: isDark ? 0.46 : 0.6,
                  transform: [{ scaleX: -1 }],
                },
              ]}
              resizeMode="contain"
              accessible={false}
            />
            <Image
              pointerEvents="none"
              source={HOME_FRAME_CORNER}
              style={[
                styles.decorCorner,
                styles.decorCornerBottomRight,
                {
                  tintColor: colors.brandText,
                  opacity: isDark ? 0.46 : 0.6,
                  transform: [{ scaleX: -1 }, { scaleY: -1 }],
                },
              ]}
              resizeMode="contain"
              accessible={false}
            />
            <Image
              pointerEvents="none"
              source={HOME_FRAME_CORNER}
              style={[
                styles.decorCorner,
                styles.decorCornerBottomLeft,
                {
                  tintColor: colors.brandText,
                  opacity: isDark ? 0.46 : 0.6,
                  transform: [{ scaleY: -1 }],
                },
              ]}
              resizeMode="contain"
              accessible={false}
            />
            <Image
              source={LOTUS}
              style={[styles.lotus, { tintColor: colors.primary }]}
              resizeMode="contain"
            />

            <Text
              style={[
                styles.sloka,
                {
                  color: colors.text,
                  fontStyle: language === "en" ? "italic" : "normal",
                  fontSize: language === "en" ? 22 : 21,
                  lineHeight: language === "en" ? 36 : 35,
                },
              ]}
            >
              {sloka}
            </Text>

            <Text
              style={[
                styles.colophon,
                { color: colors.brandText, fontWeight: "700" },
              ]}
            >
              || {todayVerse.chapter}.{todayVerse.verse_number} · {todayChapterName} ||
            </Text>

            <Image
              source={FILIGREE}
              style={[styles.filigree, { tintColor: colors.primary }]}
              resizeMode="contain"
            />

            <View style={styles.actionsRow}>
              <PressableScale
                onPress={() => {
                  haptics.light();
                  setShowSurprise(true);
                }}
                style={styles.shuffleButton}
                accessibilityRole="button"
                accessibilityLabel={t("home.surpriseVerse")}
              >
                <Image
                  source={SHUFFLE_ROUND}
                  style={[styles.shuffleIcon, { tintColor: colors.brandText }]}
                  resizeMode="contain"
                  accessible={false}
                />
              </PressableScale>
              <PressableScale
                onPress={() => {
                  haptics.medium();
                  router.push(ROUTES.verse(todayVerse.id));
                }}
                style={[
                  styles.primaryCta,
                  {
                    backgroundColor: colors.brandText,
                    borderColor: colors.brandText,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={t("home.readTodaysVerse")}
                accessibilityState={{ selected: sealedToday }}
              >
                {sealedToday ? (
                  <Ionicons
                    name="checkmark"
                    size={18}
                    color={colors.onPrimary}
                    accessible={false}
                  />
                ) : null}
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  maxFontSizeMultiplier={1.3}
                  style={[styles.primaryCtaText, { color: colors.onPrimary }]}
                >
                  {t("home.readTodaysVerse")}
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color={colors.onPrimary}
                  accessible={false}
                />
              </PressableScale>
            </View>

          </View>
        ) : null}

        <ContinueReadingCard />

        <View style={styles.tocSection}>
            <View style={styles.tocHeaderRow}>
              <Text
                style={[
                  styles.tocHeading,
                  {
                    color: isDark ? colors.brandText : colors.text,
                    fontWeight: "600",
                  },
                ]}
              >
                {t("home.chaptersRoman")}
              </Text>
            </View>

            <View style={styles.chapterGrid}>
              {CHAPTER_ROWS.map((row, rowIndex) => (
                <View key={rowIndex} style={styles.chapterRow}>
                  {row.map((chapter) => {
                    const name = getChapterName(chapter, language);
                    const details = getChapterById(String(chapter.id));
                    const total = chapter.verses;
                    const readKeys = details
                      ? details.verses
                          .filter((verse) =>
                            isVerseRead(chapter.id, verse.verse_number)
                          )
                          .map((verse) => `${chapter.id}-${verse.verse_number}`)
                      : [];
                    const read = getCoveredVerseCount(
                      chapter.id,
                      readKeys,
                      total
                    );
                    const progress =
                      total > 0 ? Math.round((read / total) * 100) : 0;
                    const meta = `${read} / ${total} ${t("home.versesRead")}`;
                    const image = CHAPTER_IMAGES[chapter.id] ?? chapter.image;
                    return (
                      <PressableScale
                        key={chapter.id}
                        onPress={() => {
                          haptics.light();
                          router.push(ROUTES.chapter(chapter.id));
                        }}
                        pressedScale={0.98}
                        style={[
                          styles.chapterCard,
                          {
                            backgroundColor: "transparent",
                            borderColor: isGlass
                              ? GlassTokens.border
                              : colors.outline + "66",
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`${t("common.chapterN", {
                          chapter: chapter.id,
                        })} ${name}, ${meta}`}
                      >
                        <View style={styles.chapterImageWrap}>
                          <Image
                            source={image}
                            style={styles.chapterImage}
                            resizeMode="cover"
                          />
                          <View style={styles.chapterNumeralBadge}>
                            <Text
                              style={[
                                styles.chapterNumeralText,
                                { fontWeight: "700" },
                              ]}
                            >
                              {chapter.id}
                            </Text>
                          </View>
                        </View>
                        <Text
                          numberOfLines={2}
                          style={[
                            styles.chapterName,
                            {
                              color: isDark ? colors.brandText : colors.text,
                              fontWeight: "700",
                            },
                          ]}
                        >
                          {name}
                        </Text>
                        <View style={styles.chapterFooter}>
                          <Text
                            numberOfLines={1}
                            style={[styles.chapterMeta, { color: colors.textMuted }]}
                          >
                            {meta}
                          </Text>
                          <View
                            accessibilityRole="progressbar"
                            accessibilityValue={{ min: 0, max: 100, now: progress }}
                            style={[
                              styles.chapterTrack,
                              {
                                backgroundColor: isGlass
                                  ? glassRuleHairline
                                  : colors.outline + "3D",
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.chapterFill,
                                {
                                  backgroundColor: colors.brandText,
                                  width: `${progress}%`,
                                },
                              ]}
                            />
                          </View>
                        </View>
                      </PressableScale>
                    );
                  })}
                  {row.length === 1 ? <View style={styles.chapterCardSpacer} /> : null}
                </View>
              ))}
            </View>
        </View>
      </ScrollView>

      <SurpriseVerseModal
        visible={showSurprise}
        onComplete={handleSurpriseComplete}
        onClose={() => setShowSurprise(false)}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 10,
    paddingBottom: TAB_SCREEN_BOTTOM_PADDING,
  },
  leaf: {
    paddingTop: 18,
    paddingBottom: 0,
  },
  leafTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginBottom: 6,
    gap: 8,
  },
  readStatus: {
    fontSize: 11,
    ...uiBold,
  },
  readStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  lotus: {
    width: 26,
    height: 24,
    alignSelf: "center",
    marginVertical: 6,
  },
  sloka: {
    textAlign: "center",
    letterSpacing: 0,
    marginTop: 10,
    marginBottom: 8,
  },
  colophon: {
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 6,
  },
  filigree: {
    width: 160,
    height: 20,
    alignSelf: "center",
    marginVertical: 6,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 14,
  },
  shuffleButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  shuffleIcon: {
    width: 48,
    height: 48,
  },
  primaryCta: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    overflow: "hidden",
  },
  primaryCtaText: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  leafRule: {
    marginTop: 18,
    height: 3,
    justifyContent: "space-between",
  },
  ruleLine: {
    height: 1,
  },
  tocSection: {
    paddingTop: 18,
  },
  glassLeaf: {
    marginTop: 10,
    marginBottom: 4,
    paddingHorizontal: 26,
    paddingTop: 22,
    paddingBottom: 18,
    borderWidth: 1,
    borderColor: GlassTokens.border,
    borderRadius: 24,
    backgroundColor: "#FCF7EC",
    overflow: "hidden",
    shadowColor: "#4A3520",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 30,
  },
  darkLeaf: {
    marginTop: 10,
    marginBottom: 4,
    paddingHorizontal: 26,
    paddingTop: 22,
    paddingBottom: 18,
    borderWidth: 1,
    borderRadius: 24,
    backgroundColor: "#12110F",
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.3,
    shadowRadius: 30,
  },
  decorCorner: {
    position: "absolute",
    width: 100,
    height: 100,
  },
  decorCornerTopLeft: {
    top: 1,
    left: 1,
  },
  decorCornerTopRight: {
    top: 1,
    right: 1,
  },
  decorCornerBottomRight: {
    right: 1,
    bottom: 1,
  },
  decorCornerBottomLeft: {
    left: 1,
    bottom: 1,
  },
  frameOuter: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    bottom: 12,
    borderWidth: 1,
    borderRadius: 16,
  },
  frameInner: {
    position: "absolute",
    top: 15.5,
    left: 15.5,
    right: 15.5,
    bottom: 15.5,
    borderWidth: 0.6,
    borderRadius: 13,
  },
  frameCenterWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  frameCenter: {
    width: 150,
    height: 30,
  },
  tocHeaderRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 8,
  },
  tocHeading: {
    flex: 1,
    fontSize: 20,
    fontWeight: "600",
  },
  chapterGrid: {
    flexDirection: "column",
    gap: 12,
  },
  chapterRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "stretch",
  },
  chapterCard: {
    flex: 1,
    padding: 8,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "column",
  },
  chapterCardSpacer: {
    flex: 1,
  },
  chapterImageWrap: {
    height: 132,
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 10,
  },
  chapterImage: {
    width: "100%",
    height: "100%",
  },
  chapterNumeralBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    minWidth: 24,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(20, 16, 10, 0.56)",
    alignItems: "center",
    justifyContent: "center",
  },
  chapterNumeralText: {
    color: "#FFF8E7",
    fontSize: 12,
    fontWeight: "700",
  },
  chapterName: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "700",
    minHeight: 42,
  },
  chapterFooter: {
    marginTop: 8,
    gap: 6,
  },
  chapterMeta: {
    fontSize: 11,
    ...uiBold,
  },
  chapterTrack: {
    height: 3,
    width: "100%",
    borderRadius: 999,
    overflow: "hidden",
  },
  chapterFill: {
    height: "100%",
    borderRadius: 999,
  },
});

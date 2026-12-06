import { useCallback, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Text } from "react-native-paper";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { ScreenShell, SCREEN_BOTTOM_PADDING } from "@/components/layout/ScreenShell";
import SurpriseVerseModal from "@/components/modals/SurpriseVerseModal";
import { useAppTheme } from "@/hooks/useAppTheme";
import { glassRuleHairline, glassRuleStrong, uiBold } from "@/theme/design-tokens";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTodayKey } from "@/hooks/useTodayKey";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { tracking } from "@/lib/i18n";
import { getDisplayFont } from "@/lib/display-font";
import { getScriptureFont } from "@/lib/scripture-font";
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

const LOTUS = require("../../assets/images/lotus-simple.png");
const FILIGREE = require("../../assets/images/filigree-swirl.png");

function roman(value: number): string {
  const pairs: [number, string][] = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let n = value;
  let out = "";
  for (const [amount, glyph] of pairs) {
    while (n >= amount) {
      out += glyph;
      n -= amount;
    }
  }
  return out;
}

export default function HomeScreen() {
  const { colors, isGlass } = useAppTheme();
  const { language, uiLanguage } = useContentLanguage();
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

  const eyebrowTracking = tracking(uiLanguage, 1);

  return (
    <ScreenShell>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {todayVerse ? (
          <View style={[styles.leaf, isGlass && styles.glassLeaf]}>
            {isGlass ? (
              <LinearGradient
                pointerEvents="none"
                colors={[
                  "rgba(255,255,255,0.38)",
                  "rgba(255,255,255,0.04)",
                  "rgba(202,232,226,0.10)",
                ]}
                locations={[0, 0.52, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View style={styles.leafTop}>
              <Text
                style={[
                  styles.eyebrow,
                  {
                    color: colors.brandText,
                    letterSpacing: eyebrowTracking,
                    textTransform: uiLanguage === "en" ? "uppercase" : "none",
                  },
                ]}
              >
                {t("home.label")} · {t("home.kicker", {
                  chapter: roman(todayVerse.chapter),
                  verse: todayVerse.verse_number,
                })}
              </Text>
              {sealedToday ? (
                <View style={styles.readStatusRow}>
                  <Ionicons
                    name="checkmark-circle"
                    size={15}
                    color={colors.success}
                    accessible={false}
                  />
                  <Text style={[styles.readStatus, { color: colors.success }]}>
                    {t("home.readToday")}
                  </Text>
                </View>
              ) : (
                <Text style={[styles.readStatus, { color: colors.textMuted }]}>
                  {t("home.notReadToday")}
                </Text>
              )}
            </View>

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
                  fontFamily: getScriptureFont(language),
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
                { color: colors.brandText, fontFamily: getDisplayFont(language, "bold") },
              ]}
            >
              || {todayVerse.chapter}.{todayVerse.verse_number} · {todayChapterName} ||
            </Text>

            <Image
              source={FILIGREE}
              style={[styles.filigree, { tintColor: colors.primary }]}
              resizeMode="contain"
            />

            <Pressable
              onPress={() => {
                haptics.medium();
                router.push(ROUTES.verse(todayVerse.id));
              }}
              style={[
                styles.primaryCta,
                {
                  backgroundColor: isGlass ? "transparent" : colors.brandText,
                  borderColor: isGlass
                    ? "rgba(255,255,255,0.32)"
                    : colors.brandText,
                },
              ]}
              accessibilityRole="button"
            >
              {isGlass ? (
                <LinearGradient
                  pointerEvents="none"
                  colors={["#8F6710", "#6F4E0B", "#8A6410"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              <Text style={[styles.primaryCtaText, { color: colors.onPrimary }]}>
                {t("home.readTodaysVerse")} →
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                haptics.light();
                setShowSurprise(true);
              }}
              style={[
                styles.surpriseRow,
                {
                  backgroundColor: isGlass
                    ? "rgba(255,255,255,0.14)"
                    : colors.surface,
                  borderColor: isGlass
                    ? glassRuleStrong
                    : colors.outline + "47",
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={t("home.surpriseVerse")}
            >
              <Ionicons
                name="gift-outline"
                size={18}
                color={colors.brandText}
                accessible={false}
              />
              <Text style={[styles.dualText, { color: colors.brandText }]}>
                {t("home.surpriseVerse")}
              </Text>
            </Pressable>

            {!isGlass ? (
              <View style={styles.leafRule}>
                <View style={[styles.ruleLine, { backgroundColor: colors.outline + "8C" }]} />
                <View style={[styles.ruleLine, { backgroundColor: colors.outline + "8C" }]} />
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.tocSection}>
            <View style={styles.tocHeaderRow}>
              <Text
                style={[
                  styles.tocHeading,
                  { color: colors.text, fontFamily: getDisplayFont(uiLanguage, "semi") },
                ]}
              >
                {t("home.chaptersRoman")}
              </Text>
            </View>

            <View style={styles.tocList}>
              {CHAPTER_SUMMARIES.map((chapter) => {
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
                const progress = total > 0 ? Math.round((read / total) * 100) : 0;
                const meta = `${read} / ${total} ${t("home.versesCompleted")}`;
                return (
                  <Pressable
                    key={chapter.id}
                    onPress={() => {
                      haptics.light();
                      router.push(ROUTES.chapter(chapter.id));
                    }}
                    style={[
                      styles.tocRow,
                      {
                        borderBottomColor: isGlass
                          ? glassRuleHairline
                          : colors.outline + "47",
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${t("common.chapterN", { chapter: chapter.id })} ${name}, ${meta}`}
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                      style={[
                        styles.tocNumeral,
                        { color: colors.brandText, fontFamily: getDisplayFont(uiLanguage, "bold") },
                      ]}
                    >
                      {roman(chapter.id)}
                    </Text>
                    <View style={styles.tocBody}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.tocName,
                          { color: colors.text, fontFamily: getDisplayFont(language, "bold") },
                        ]}
                      >
                        {name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[styles.tocMeta, { color: colors.textMuted }]}
                      >
                        {meta}
                      </Text>
                      <View
                        accessibilityRole="progressbar"
                        accessibilityValue={{ min: 0, max: 100, now: progress }}
                        style={[
                          styles.tocTrack,
                          {
                            backgroundColor: isGlass
                              ? glassRuleHairline
                              : colors.outline + "47",
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.tocFill,
                            { backgroundColor: colors.brandText, width: `${progress}%` },
                          ]}
                        />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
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
    paddingHorizontal: 14,
    // Home carries the continue-reading bar above the nav dock.
    paddingBottom: SCREEN_BOTTOM_PADDING + 56,
  },
  leaf: {
    paddingTop: 18,
    paddingBottom: 0,
  },
  leafTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
    gap: 8,
  },
  eyebrow: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: "700",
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
  primaryCta: {
    minHeight: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    overflow: "hidden",
  },
  primaryCtaText: {
    fontFamily: "PlayfairDisplay_700Bold",
    fontSize: 16,
    fontWeight: "700",
  },
  surpriseRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 10,
  },
  dualText: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 14,
    fontWeight: "600",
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
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.78)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.36)",
    overflow: "hidden",
    shadowColor: "#4A3520",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 30,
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
  tocList: {
    flexDirection: "column",
  },
  tocRow: {
    width: "100%",
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    paddingHorizontal: 2,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  tocNumeral: {
    width: 44,
    flexShrink: 0,
    fontSize: 16,
    fontWeight: "700",
    paddingTop: 2,
  },
  tocBody: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  tocName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
  },
  tocMeta: {
    fontSize: 11,
    ...uiBold,
    marginTop: 2,
  },
  tocTrack: {
    height: 4,
    width: "100%",
    marginTop: 6,
    borderRadius: 2,
    overflow: "hidden",
  },
  tocFill: {
    height: "100%",
    borderRadius: 2,
  },
});

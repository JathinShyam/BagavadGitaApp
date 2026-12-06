import { useMemo, useState } from "react";
import {
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Text } from "react-native-paper";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { ScreenShell, SCREEN_BOTTOM_PADDING } from "@/components/layout/ScreenShell";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { tracking } from "@/lib/i18n";
import { getDisplayFont } from "@/lib/display-font";
import { getReadingFont } from "@/lib/reading-font";
import { glassRuleHairline, glassRuleStrong } from "@/theme/design-tokens";
import { CATEGORIES, getCategoryName } from "@/data/explore-categories";
import {
  TOPIC_BACKGROUNDS,
  TOPIC_BG_FALLBACK,
} from "@/constants/topic-icons";
import { MIN_QUERY_LENGTH, searchVerses } from "@/lib/verse-search";
import { ROUTES } from "@/constants/routes";

const CONCH = require("../../../assets/images/krishna-conch.png");

/** Direction 04 opens with the six curated "states of mind" plates. */
const CURATED_ORDER = [
  "seeking-peace",
  "uncontrolled-mind",
  "anger",
  "practising-forgiveness",
  "losing-hope",
  "fear",
];
const DISPLAY_CATEGORIES = [
  ...CURATED_ORDER.map((id) => CATEGORIES.find((category) => category.id === id)).filter(
    (category): category is (typeof CATEGORIES)[number] => !!category
  ),
  ...CATEGORIES.filter((category) => !CURATED_ORDER.includes(category.id)),
];
/** Two fixed columns, so narrow phones can never collapse the grid to one. */
const TOPIC_ROWS: (typeof CATEGORIES)[] = [];
for (let index = 0; index < DISPLAY_CATEGORIES.length; index += 2) {
  TOPIC_ROWS.push(DISPLAY_CATEGORIES.slice(index, index + 2));
}

export default function ExploreScreen() {
  const { colors, isGlass } = useAppTheme();
  const { language, uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState("");

  const trimmed = query.trim();
  const showSearch = trimmed.length >= MIN_QUERY_LENGTH;
  const results = useMemo(
    () => (showSearch ? searchVerses(trimmed, language) : []),
    [language, showSearch, trimmed]
  );

  const letterSpacing = tracking(uiLanguage, 1);

  return (
    <ScreenShell>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <Image
            source={CONCH}
            style={[styles.conch, { tintColor: colors.primary }]}
            resizeMode="contain"
          />
          <Text
            style={[
              styles.eyebrow,
              {
                color: colors.brandText,
                letterSpacing,
                textTransform: uiLanguage === "en" ? "uppercase" : "none",
              },
            ]}
          >
            {t("explore.concordanceEyebrow")}
          </Text>
          <Text
            style={[
              styles.heading,
              { color: colors.text, fontFamily: getDisplayFont(uiLanguage, "bold") },
            ]}
          >
            {t("explore.moodHeading")}
          </Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            {t("explore.moodSub")}
          </Text>

          <View
            style={[
              styles.searchField,
              {
                backgroundColor: isGlass
                  ? "rgba(255,255,255,0.28)"
                  : colors.surface,
                borderColor: isGlass
                  ? glassRuleStrong
                  : colors.outline + "8C",
              },
            ]}
          >
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("explore.searchConcordance")}
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              accessibilityLabel={t("explore.searchConcordanceA11y")}
            />
            {query.length > 0 ? (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setQuery("");
                }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t("explore.searchClear")}
              >
                <Text style={[styles.clear, { color: colors.textMuted }]}>✕</Text>
              </Pressable>
            ) : null}
          </View>

          {showSearch ? (
            <View style={styles.results}>
              <Text
                style={[
                  styles.eyebrow,
                  {
                    color: colors.brandText,
                    letterSpacing,
                    textTransform: uiLanguage === "en" ? "uppercase" : "none",
                  },
                ]}
              >
                {t("explore.passagesFound", {
                  count: results.length,
                  plural: uiLanguage === "en" && results.length !== 1 ? "s" : "",
                })}
              </Text>
              {results.length > 0 ? (
                results.map((hit) => (
                  <Pressable
                    key={hit.verse.id}
                    onPress={() => {
                      haptics.light();
                      router.push(ROUTES.verse(hit.verse.id));
                    }}
                    style={[
                      styles.resultRow,
                      {
                        borderBottomColor: isGlass
                          ? glassRuleHairline
                          : colors.outline + "47",
                      },
                    ]}
                    accessibilityRole="button"
                  >
                    <View style={styles.resultTop}>
                      <Text style={[styles.resultRef, { color: colors.brandText }]}>
                        {t("common.chapterVerseN", {
                          chapter: hit.verse.chapter,
                          verse: hit.verse.verse_number,
                        })}
                      </Text>
                      <Text style={[styles.resultTag, { color: colors.textMuted }]}>
                        {hit.topicId
                          ? getCategoryName(
                              CATEGORIES.find((c) => c.id === hit.topicId) ?? CATEGORIES[0],
                              language
                            )
                          : t("explore.searchPassage")}{" "}
                        ›
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.resultSnippet,
                        { color: colors.text, fontFamily: getReadingFont(language) },
                      ]}
                    >
                      {hit.snippet.slice(0, 125)}…
                    </Text>
                  </Pressable>
                ))
              ) : (
                <View
                  style={[
                    styles.noMatch,
                    {
                      borderColor: isGlass
                        ? glassRuleStrong
                        : colors.outline + "8C",
                    },
                  ]}
                >
                  <Text style={[styles.noMatchText, { color: colors.textMuted }]}>
                    {t("explore.searchNoMatch")}
                  </Text>
                </View>
              )}
            </View>
          ) : (
            <>
              <Text
                style={[
                  styles.eyebrow,
                  styles.topicsEyebrow,
                  {
                    color: colors.brandText,
                    letterSpacing,
                    textTransform: uiLanguage === "en" ? "uppercase" : "none",
                  },
                ]}
              >
                {t("explore.concordanceTopics")}
              </Text>

              <View style={styles.grid}>
                {TOPIC_ROWS.map((row, rowIndex) => (
                  <View key={rowIndex} style={styles.tileRow}>
                    {row.map((category) => {
                      const bg = TOPIC_BACKGROUNDS[category.id] ?? TOPIC_BG_FALLBACK;
                      return (
                        <Pressable
                          key={category.id}
                          onPress={() => {
                            haptics.selection();
                            router.push(ROUTES.exploreCategory(category.id));
                          }}
                          style={[
                            styles.tile,
                            {
                              borderColor: isGlass
                                ? glassRuleStrong
                                : colors.outline + "8C",
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`${getCategoryName(category, language)} — ${t(
                            "common.versesN",
                            { count: category.verses.length }
                          )}`}
                        >
                          <ImageBackground source={bg} style={styles.tileImage}>
                            <LinearGradient
                              colors={[
                                `${category.gradient[0]}88`,
                                `${category.gradient[1]}CC`,
                              ]}
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 1 }}
                              style={StyleSheet.absoluteFill}
                            />
                            <LinearGradient
                              pointerEvents="none"
                              colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.42)"]}
                              start={{ x: 0.5, y: 0.15 }}
                              end={{ x: 0.5, y: 1 }}
                              style={StyleSheet.absoluteFill}
                            />
                            <View style={styles.tileCopy}>
                              <Text
                                style={[
                                  styles.tileTitle,
                                  { fontFamily: getDisplayFont(language, "bold") },
                                ]}
                                numberOfLines={2}
                              >
                                {getCategoryName(category, language)}
                              </Text>
                              <Text style={styles.tileCount}>
                                {t("common.versesN", {
                                  count: category.verses.length,
                                })}
                              </Text>
                            </View>
                          </ImageBackground>
                        </Pressable>
                      );
                    })}
                    {row.length === 1 ? <View style={styles.tileSpacer} /> : null}
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 22,
    paddingBottom: SCREEN_BOTTOM_PADDING,
  },
  top: {
    paddingTop: 12,
    position: "relative",
  },
  conch: {
    position: "absolute",
    top: 2,
    right: -6,
    width: 94,
    height: 107,
    opacity: 0.34,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
  },
  heading: {
    fontSize: 24,
    fontWeight: "700",
    marginTop: 4,
    lineHeight: 30,
    paddingRight: 60,
  },
  sub: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
    marginBottom: 12,
  },
  searchField: {
    height: 44,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  clear: {
    fontSize: 14,
    fontWeight: "700",
  },
  results: {
    marginBottom: 18,
  },
  resultRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    paddingHorizontal: 4,
    gap: 4,
  },
  resultTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  resultRef: {
    fontFamily: "PlayfairDisplay_700Bold",
    fontSize: 14,
    fontWeight: "700",
  },
  resultTag: {
    fontSize: 11,
    maxWidth: "52%",
  },
  resultSnippet: {
    fontSize: 14.5,
    lineHeight: 23,
  },
  noMatch: {
    borderWidth: 1,
    borderStyle: "dashed",
    padding: 18,
    alignItems: "center",
    marginTop: 8,
  },
  noMatchText: {
    fontSize: 13,
    textAlign: "center",
  },
  topicsEyebrow: {
    marginBottom: 10,
  },
  grid: {
    flexDirection: "column",
    gap: 10,
  },
  tileRow: {
    flexDirection: "row",
    gap: 10,
  },
  tile: {
    flex: 1,
    height: 84,
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: 1,
  },
  tileSpacer: {
    flex: 1,
  },
  tileImage: {
    flex: 1,
    justifyContent: "flex-end",
  },
  tileCopy: {
    padding: 10,
  },
  tileTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  tileCount: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 11,
    marginTop: 1,
  },
});

import { useMemo, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Text } from "@/components/ui/AppText";
import { getInputFont } from "@/lib/app-font";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import {
  ScreenShell,
  TAB_SCREEN_BOTTOM_PADDING,
} from "@/components/layout/ScreenShell";
import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { tracking } from "@/lib/i18n";
import {
  GlassTokens,
  Radius,
  Type,
  glassRuleHairline,
  glassRuleStrong,
} from "@/theme/design-tokens";
import { CATEGORIES, getCategoryName } from "@/data/explore-categories";
import {
  TOPIC_BACKGROUNDS,
  TOPIC_BG_FALLBACK,
  TOPIC_ICONS,
} from "@/constants/topic-icons";
import { MIN_QUERY_LENGTH, searchVerses } from "@/lib/verse-search";
import { graphemePrefix } from "@/lib/grapheme";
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
  const [searchFocused, setSearchFocused] = useState(false);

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
              styles.heading,
              { color: colors.text, fontWeight: "700" },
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
                  ? GlassTokens.surfaceSoft
                  : colors.surface,
                borderColor: searchFocused
                  ? colors.brandText
                  : isGlass
                    ? glassRuleStrong
                    : colors.outline + "55",
              },
            ]}
          >
            <Ionicons
              name="search"
              size={18}
              color={searchFocused ? colors.brandText : colors.textMuted}
              accessible={false}
            />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder={t("explore.searchConcordance")}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.searchInput,
                { color: colors.text, outlineColor: colors.brandText, fontFamily: getInputFont(uiLanguage, query) },
              ]}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              accessibilityLabel={t("explore.searchConcordanceA11y")}
            />
            {query.length > 0 ? (
              <PressableScale
                onPress={() => {
                  haptics.selection();
                  setQuery("");
                }}
                style={styles.clearButton}
                accessibilityRole="button"
                accessibilityLabel={t("explore.searchClear")}
              >
                <Ionicons
                  name="close"
                  size={18}
                  color={colors.textMuted}
                  accessible={false}
                />
              </PressableScale>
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
                  <PressableScale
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
                      <View style={styles.resultMeta}>
                        <Text style={[styles.resultTag, { color: colors.textMuted }]}>
                          {hit.topicId
                            ? getCategoryName(
                                CATEGORIES.find((c) => c.id === hit.topicId) ?? CATEGORIES[0],
                                language
                              )
                            : t("explore.searchPassage")}
                        </Text>
                        <Ionicons
                          name="chevron-forward"
                          size={14}
                          color={colors.brandText}
                          accessible={false}
                        />
                      </View>
                    </View>
                    <Text
                      style={[
                        styles.resultSnippet,
                        { color: colors.text },
                      ]}
                    >
                      {graphemePrefix(hit.snippet, 125)}…
                    </Text>
                  </PressableScale>
                ))
              ) : (
                <View
                  style={[
                    styles.noMatch,
                    {
                      backgroundColor: isGlass
                        ? GlassTokens.surfaceSoft
                        : colors.surface,
                      borderColor: isGlass
                        ? glassRuleStrong
                        : colors.outline + "47",
                    },
                  ]}
                >
                  <Ionicons
                    name="search-outline"
                    size={22}
                    color={colors.textMuted}
                    accessible={false}
                  />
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
                      const topicIcon = TOPIC_ICONS[category.id];
                      const bg = TOPIC_BACKGROUNDS[category.id] ?? TOPIC_BG_FALLBACK;
                      return (
                        <PressableScale
                          key={category.id}
                          onPress={() => {
                            haptics.selection();
                            router.push(ROUTES.exploreCategory(category.id));
                          }}
                          style={[
                            styles.tile,
                            { borderColor: "rgba(255,255,255,0.14)" },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`${getCategoryName(category, language)} — ${t(
                            "common.versesN",
                            { count: category.verses.length }
                          )}`}
                        >
                          <Image
                            source={bg}
                            style={StyleSheet.absoluteFill}
                            resizeMode="cover"
                            accessible={false}
                          />
                          <LinearGradient
                            pointerEvents="none"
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
                            colors={[
                              "rgba(0,0,0,0.04)",
                              "rgba(0,0,0,0.45)",
                            ]}
                            start={{ x: 0.5, y: 0.1 }}
                            end={{ x: 0.5, y: 1 }}
                            style={StyleSheet.absoluteFill}
                          />
                          <View style={styles.tileContent}>
                            <View style={styles.tileTop}>
                              {topicIcon ? (
                                <Image
                                  source={topicIcon}
                                  style={styles.tileIcon}
                                  resizeMode="contain"
                                  accessible={false}
                                />
                              ) : (
                                <Ionicons
                                  name={category.icon as keyof typeof Ionicons.glyphMap}
                                  size={24}
                                  color="#FFFFFF"
                                  accessible={false}
                                />
                              )}
                            </View>
                            <Text
                              style={styles.tileTitle}
                              numberOfLines={2}
                            >
                              {getCategoryName(category, language)}
                            </Text>
                            <Text style={styles.tileCount}>
                              {t("common.versesN", {
                                count: category.verses.length,
                              })}
                            </Text>
                            <View style={styles.tileFooter}>
                              <Text style={styles.tileStatus}>
                                {t("common.open")}
                              </Text>
                              <View style={styles.tileAction}>
                                <Ionicons
                                  name="arrow-forward"
                                  size={15}
                                  color="#FFFFFF"
                                  accessible={false}
                                />
                              </View>
                            </View>
                          </View>
                        </PressableScale>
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
    paddingHorizontal: 10,
    paddingBottom: TAB_SCREEN_BOTTOM_PADDING,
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
    ...Type.caption,
    fontSize: 12,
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
    height: 48,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingLeft: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  clearButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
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
    fontSize: 14,
    fontWeight: "700",
  },
  resultMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    maxWidth: "56%",
  },
  resultTag: {
    ...Type.caption,
    fontSize: 12,
  },
  resultSnippet: {
    fontSize: 14.5,
    lineHeight: 23,
  },
  noMatch: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    padding: 20,
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  noMatchText: {
    ...Type.bodySm,
    textAlign: "center",
  },
  topicsEyebrow: {
    marginBottom: 10,
  },
  grid: {
    flexDirection: "column",
    gap: 12,
  },
  tileRow: {
    flexDirection: "row",
    gap: 12,
  },
  tile: {
    flex: 1,
    minHeight: 164,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 1,
  },
  tileSpacer: {
    flex: 1,
  },
  tileContent: {
    flex: 1,
    padding: 14,
  },
  tileTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  tileIcon: {
    width: 28,
    height: 28,
    tintColor: "#FFFFFF",
    opacity: 0.95,
  },
  tileTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "700",
    marginTop: 12,
    paddingRight: 2,
  },
  tileCount: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 3,
  },
  tileFooter: {
    marginTop: "auto",
    paddingTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  tileStatus: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 11,
    fontWeight: "700",
  },
  tileAction: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
});

import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { useLocalSearchParams, useRouter } from "expo-router";

import { ScreenShell, SCREEN_BOTTOM_PADDING } from "@/components/layout/ScreenShell";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { CATEGORIES, getCategoryName } from "@/data/explore-categories";
import { getVerseById } from "@/data/verses/verse-catalog";
import { getVerseMeaning } from "@/lib/verse-content";
import { getDisplayFont } from "@/lib/display-font";
import { getReadingFont } from "@/lib/reading-font";
import { glassRuleHairline, glassRuleStrong } from "@/theme/design-tokens";
import { haptics } from "@/lib/haptics";
import { tracking } from "@/lib/i18n";
import { ROUTES } from "@/constants/routes";
import { getRouteParam } from "@/lib/route-params";

/**
 * Deep-linkable topic folio. The Explore grid expands its prescription inline,
 * but a shared `/explore/[categoryId]` link still needs the same editorial page.
 */
export default function ExploreCategoryScreen() {
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const { colors, isGlass } = useAppTheme();
  const { language, uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const category = CATEGORIES.find((item) => item.id === getRouteParam(categoryId));

  if (!category) {
    return (
      <ScreenShell>
        <View style={styles.notFound}>
          <Text style={{ color: colors.text }}>{t("explore.notFound")}</Text>
        </View>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          onPress={() => {
            haptics.light();
            router.back();
          }}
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
            styles.eyebrow,
            {
              color: colors.brandText,
              letterSpacing: tracking(uiLanguage, 1),
              textTransform: uiLanguage === "en" ? "uppercase" : "none",
            },
          ]}
        >
          {t("explore.concordanceEyebrow")}
        </Text>
        <Text
          style={[
            styles.title,
            { color: colors.text, fontFamily: getDisplayFont(language, "bold") },
          ]}
        >
          {getCategoryName(category, language)}
        </Text>
        <Text style={[styles.sub, { color: colors.textMuted }]}>
          {t("common.versesN", { count: category.verses.length })}
        </Text>

        <View style={styles.list}>
          {category.verses.map((verseId) => {
            const verse = getVerseById(verseId);
            const meaning = verse ? getVerseMeaning(verse, language) : "";
            return (
              <Pressable
                key={verseId}
                onPress={() => {
                  haptics.light();
                  router.push(ROUTES.verse(verseId));
                }}
                style={[
                  styles.row,
                  {
                    borderBottomColor: isGlass
                      ? glassRuleHairline
                      : colors.outline + "47",
                  },
                ]}
                accessibilityRole="button"
              >
                <View style={styles.rowTop}>
                  <Text
                    style={[
                      styles.ref,
                      {
                        color: colors.brandText,
                        fontFamily: getDisplayFont(uiLanguage, "bold"),
                      },
                    ]}
                  >
                    {t("common.chapterVerseN", {
                      chapter: verse?.chapter ?? verseId.split("-")[0],
                      verse: verse?.verse_number ?? verseId.split("-").slice(1).join("-"),
                    })}
                  </Text>
                  <Text style={[styles.open, { color: colors.brandText }]}>
                    {t("chapter.openVerse")}
                  </Text>
                </View>
                <Text
                  numberOfLines={3}
                  style={[
                    styles.meaning,
                    { color: colors.text, fontFamily: getReadingFont(language) },
                  ]}
                >
                  {meaning}
                </Text>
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
    marginBottom: 12,
  },
  backText: {
    fontSize: 11,
    fontWeight: "600",
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    marginTop: 2,
  },
  sub: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  list: {
    flexDirection: "column",
  },
  row: {
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  ref: {
    fontSize: 14,
    fontWeight: "700",
  },
  open: {
    fontSize: 13.3,
    fontWeight: "700",
  },
  meaning: {
    marginTop: 4,
    fontSize: 14.5,
    lineHeight: 23,
  },
});

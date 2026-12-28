import { Image, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import {
  ScreenShell,
  TAB_SCREEN_BOTTOM_PADDING,
} from "@/components/layout/ScreenShell";
import { PressableScale } from "@/components/ui/PressableScale";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { CATEGORIES, getCategoryName } from "@/data/explore-categories";
import {
  TOPIC_BACKGROUNDS,
  TOPIC_BG_FALLBACK,
  TOPIC_ICONS,
} from "@/constants/topic-icons";
import { getVerseById } from "@/data/verses/verse-catalog";
import { getVerseMeaning } from "@/lib/verse-content";
import { Type } from "@/theme/design-tokens";
import { haptics } from "@/lib/haptics";
import { ROUTES } from "@/constants/routes";
import { getRouteParam } from "@/lib/route-params";

/**
 * Deep-linkable topic folio. The Explore grid expands its prescription inline,
 * but a shared `/explore/[categoryId]` link still needs the same editorial page.
 */
export default function ExploreCategoryScreen() {
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const category = CATEGORIES.find((item) => item.id === getRouteParam(categoryId));

  if (!category) {
    return (
      <ScreenShell showTopBar={false}>
        <View style={styles.notFound}>
          <Text style={[styles.notFoundText, { color: "#FFF8E7" }]}>
            {t("explore.notFound")}
          </Text>
        </View>
      </ScreenShell>
    );
  }

  const topicBg = TOPIC_BACKGROUNDS[category.id] ?? TOPIC_BG_FALLBACK;
  const topicIcon = TOPIC_ICONS[category.id];

  return (
    <ScreenShell showTopBar={false}>
      <StatusBar barStyle="light-content" />
      <View style={styles.root}>
        <View pointerEvents="none" style={styles.backdrop}>
          <Image
            source={topicBg}
            style={styles.backdropImage}
            resizeMode="cover"
            accessible={false}
          />
          <LinearGradient
            colors={[
              `${category.gradient[0]}B8`,
              `${category.gradient[1]}F2`,
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={[
              "rgba(0,0,0,0.06)",
              "rgba(0,0,0,0.24)",
              "rgba(0,0,0,0.44)",
            ]}
            locations={[0, 0.5, 1]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <PressableScale
            onPress={() => {
              haptics.light();
              if (router.canDismiss()) router.back();
              else router.replace(ROUTES.explore);
            }}
            pressedScale={0.92}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color="#FFFFFF"
              accessible={false}
            />
          </PressableScale>

          <View style={styles.header}>
            {topicIcon ? (
              <Image
                source={topicIcon}
                style={styles.headerIcon}
                resizeMode="contain"
                accessible={false}
              />
            ) : (
              <Ionicons
                name={category.icon as keyof typeof Ionicons.glyphMap}
                size={54}
                color="#FFFFFF"
                accessible={false}
              />
            )}
            <View style={styles.headerCopy}>
              <Text accessibilityRole="header" style={styles.title}>
                {getCategoryName(category, language)}
              </Text>
              <Text style={styles.count}>
                {t("common.versesN", { count: category.verses.length })}
              </Text>
            </View>
          </View>

          <View style={styles.list}>
            {category.verses.map((verseId) => {
              const verse = getVerseById(verseId);
              const meaning = verse ? getVerseMeaning(verse, language) : "";
              const ref = t("common.chapterVerseN", {
                chapter: verse?.chapter ?? verseId.split("-")[0],
                verse: verse?.verse_number ?? verseId.split("-").slice(1).join("-"),
              });
              return (
                <PressableScale
                  key={verseId}
                  onPress={() => {
                    haptics.light();
                    router.push(ROUTES.verse(verseId));
                  }}
                  style={styles.row}
                  accessibilityRole="button"
                  accessibilityLabel={`${ref}: ${meaning}`}
                >
                  <View style={styles.rowTop}>
                    <Text style={styles.ref}>{ref}</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color="#F6DC96"
                      accessible={false}
                    />
                  </View>
                  <Text numberOfLines={3} style={styles.meaning}>
                    {meaning}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  backdropImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  scroll: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: TAB_SCREEN_BOTTOM_PADDING,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(20, 18, 16, 0.34)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 255, 255, 0.36)",
    marginBottom: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 18,
  },
  headerIcon: {
    width: 62,
    height: 62,
    tintColor: "#FFFFFF",
    opacity: 0.96,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "700",
    textShadowColor: "rgba(0,0,0,0.25)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  count: {
    color: "rgba(255,255,255,0.80)",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    marginTop: 2,
  },
  notFound: {
    flex: 1,
    padding: 24,
    backgroundColor: "#2B1414",
  },
  notFoundText: {
    ...Type.body,
  },
  list: {
    flexDirection: "column",
  },
  row: {
    paddingVertical: 15,
    paddingHorizontal: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.20)",
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  ref: {
    ...Type.label,
    fontSize: 15,
    color: "#F6DC96",
    fontWeight: "700",
  },
  meaning: {
    ...Type.readingSm,
    color: "rgba(255,250,240,0.94)",
    marginTop: 4,
    textShadowColor: "rgba(0,0,0,0.16)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});

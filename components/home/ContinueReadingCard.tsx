import { StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { getVerseForDate } from "@/lib/daily-verse";
import { VERSE_SEQUENCES } from "@/constants/verse-sequences";
import { getVerseById } from "@/data/verses/verse-catalog";
import { ROUTES } from "@/constants/routes";
import {
  GlassTokens,
  Radius,
  Spacing,
  Type,
  glassRuleStrong,
  uiBold,
} from "@/theme/design-tokens";

/**
 * Home's resume row. Lives in the page now that native tabs own the bottom
 * bar; keeps the Patra card treatment of the old dock accessory.
 */
export function ContinueReadingCard() {
  const { colors, isGlass } = useAppTheme();
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const { lastReadVerseId } = useReadingProgress();
  const router = useRouter();

  const daily = getVerseForDate(new Date(), language);
  const resumeId = lastReadVerseId ?? daily?.id ?? "2-47";
  const resumeVerse = getVerseById(resumeId) ?? getVerseById("2-47");
  const resumeChapter = resumeVerse?.chapter ?? 2;
  const resumeNumber = resumeVerse?.verse_number ?? "47";
  const sequence = VERSE_SEQUENCES[resumeChapter] ?? [];
  const sequenceIndex = sequence.findIndex((entry) => entry === resumeNumber);
  const nextNumber = sequenceIndex >= 0 ? sequence[sequenceIndex + 1] : undefined;
  const nextVerse = nextNumber ? getVerseById(`${resumeChapter}-${nextNumber}`) : null;

  const meta = [
    t("common.chapterVerseShortN", {
      chapter: resumeChapter,
      verse: resumeNumber,
    }),
    nextVerse
      ? t("home.nextToRead", {
          ref: `${nextVerse.chapter}.${nextVerse.verse_number}`,
        })
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <PressableScale
      onPress={() => {
        haptics.light();
        router.push(ROUTES.verse(resumeId));
      }}
      style={[
        styles.card,
        {
          backgroundColor: isGlass ? GlassTokens.surfaceSoft : colors.raised,
          borderColor: isGlass ? glassRuleStrong : colors.outline + "8C",
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${t("home.continueReading")}, ${meta}`}
    >
      <View style={[styles.icon, { backgroundColor: colors.brandText }]}>
        <Ionicons
          name="book-outline"
          size={18}
          color={colors.onPrimary}
          accessible={false}
        />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.label, { color: colors.text }]}>
          {t("home.continueReading")}
        </Text>
        <Text numberOfLines={1} style={[styles.meta, { color: colors.textMuted }]}>
          {meta}
        </Text>
      </View>
      <View
        style={[
          styles.arrowBox,
          {
            borderColor: isGlass ? GlassTokens.borderStrong : colors.outline + "55",
            backgroundColor: isGlass ? GlassTokens.surfaceSoft : "transparent",
          },
        ]}
      >
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors.brandText}
          accessible={false}
        />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: Spacing.md,
    minHeight: 54,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    ...Type.label,
    ...uiBold,
    fontSize: 13,
  },
  meta: {
    ...Type.caption,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  arrowBox: {
    width: 36,
    height: 30,
    borderRadius: Radius.sm - 2,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default ContinueReadingCard;

import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { getAppTitle } from "@/constants/languages";
import { ROUTES } from "@/constants/routes";
import { PracticeCalendarModal } from "@/components/practice/PracticeCalendarModal";
import { getStreakWeek } from "@/lib/streak";
import { GlassTokens } from "@/theme/design-tokens";

const STREAK_LOGO = require("../../assets/images/streak-logo.png");
const BRAND_DIYA_LOGO = require("../../assets/images/topbar-diya-logo.png");

/**
 * Patra top bar: brand + streak orb + settings orb over a double rule.
 * Shared by the three tab roots so the folio chrome never moves between them.
 */
export function TopBar() {
  const { colors, isGlass, isDark } = useAppTheme();
  const { uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const { activity, streak } = useReadingProgress();
  const router = useRouter();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const orbBackground = isGlass ? GlassTokens.surfaceStrong : colors.surfaceElevated;
  const orbBorder = isDark ? colors.outline + "55" : colors.outline + "40";
  const orbInk = colors.brandText;
  return (
    <>
      <View
        style={[
          styles.bar,
          {
            backgroundColor: isGlass
              ? GlassTokens.surface
              : isDark
                ? "rgba(8, 9, 11, 0.58)"
                : colors.background,
          },
        ]}
      >
        <Image
          source={BRAND_DIYA_LOGO}
          style={styles.brandMark}
          resizeMode="contain"
          accessible={false}
        />
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            styles.brand,
            {
              color: colors.brandText,
              fontWeight: "700",
              // Tracking is Latin-only; Indic conjuncts must not be tracked.
              letterSpacing: 0,
              // Give the brand text room for ascenders and descenders — Literata's
              // "y" descender and localized Telugu/Tamil glyphs both need extra room.
              lineHeight: uiLanguage === "en" ? 34 : 38,
            },
          ]}
        >
          {getAppTitle(uiLanguage)}
        </Text>

        <View style={styles.actions}>
          <PressableScale
            onPress={() => {
              haptics.selection();
              setCalendarOpen(true);
            }}
            hitSlop={4}
            style={[
              styles.streakOrb,
              { backgroundColor: orbBackground, borderColor: orbBorder },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t("home.streakA11y", {
              count: streak.currentStreak,
              days: getStreakWeek(activity).filter((day) => day.filled).length,
            })}
          >
            <Image
              source={STREAK_LOGO}
              style={styles.streakLogo}
              resizeMode="contain"
              accessible={false}
            />
            <Text style={[styles.streakCount, { color: orbInk }]}>
              {streak.currentStreak}
            </Text>
          </PressableScale>

          <PressableScale
            onPress={() => {
              haptics.light();
              router.push(ROUTES.settings);
            }}
            hitSlop={4}
            style={[
              styles.gearOrb,
              { backgroundColor: orbBackground, borderColor: orbBorder },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t("settings.title")}
          >
            <Ionicons
              name="settings-outline"
              size={21}
              color={orbInk}
              accessible={false}
            />
          </PressableScale>
        </View>
      </View>
      <View
        style={[styles.doubleRule, isGlass && styles.glassRule]}
        pointerEvents="none"
      >
        <View
          style={[
            styles.ruleLine,
            {
              backgroundColor: isGlass
                ? GlassTokens.border
                : colors.outline + "8C",
            },
          ]}
        />
        {!isGlass ? (
          <View
            style={[styles.ruleLine, { backgroundColor: colors.outline + "8C" }]}
          />
        ) : null}
      </View>

      <PracticeCalendarModal
        visible={calendarOpen}
        onClose={() => setCalendarOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 12,
  },
  brandMark: {
    width: 42,
    height: 42,
    marginRight: 8,
  },
  brand: {
    flex: 1,
    fontSize: 25,
    lineHeight: 29,
    paddingRight: 8,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  streakOrb: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  streakLogo: {
    width: 25,
    height: 25,
  },
  streakCount: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  gearOrb: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  doubleRule: {
    height: 3,
    justifyContent: "space-between",
    zIndex: 12,
  },
  glassRule: {
    height: 1,
  },
  ruleLine: {
    height: 1,
  },
});

export default TopBar;

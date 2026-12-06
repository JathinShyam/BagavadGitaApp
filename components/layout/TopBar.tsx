import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useAppTheme } from "@/hooks/useAppTheme";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTranslation } from "@/hooks/useTranslation";
import { getAppTitle } from "@/constants/languages";
import { getDisplayFont } from "@/lib/display-font";
import { ROUTES } from "@/constants/routes";
import { PracticeCalendarModal } from "@/components/practice/PracticeCalendarModal";
import { getStreakWeek } from "@/lib/streak";

/**
 * Patra top bar: brand + streak orb + settings orb over a double rule.
 * Shared by every screen so the folio chrome never moves between routes.
 */
export function TopBar() {
  const { colors, isGlass } = useAppTheme();
  const { uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const { activity, streak } = useReadingProgress();
  const router = useRouter();
  const [calendarOpen, setCalendarOpen] = useState(false);

  return (
    <>
      <View
        style={[
          styles.bar,
          {
            backgroundColor: isGlass
              ? "rgba(255,255,255,0.38)"
              : colors.background,
          },
        ]}
      >
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            styles.brand,
            {
              color: colors.brandText,
              fontFamily: getDisplayFont(uiLanguage, "bold"),
              // Tracking is Latin-only; Indic conjuncts must not be tracked.
              letterSpacing: 0,
              // Playfair's 29px line box clips Telugu/Tamil ascenders and
              // descenders; give localized brand text room.
              lineHeight: uiLanguage === "en" ? 29 : 36,
            },
          ]}
        >
          {getAppTitle(uiLanguage)}
        </Text>

        <View style={styles.actions}>
          <Pressable
            onPress={() => setCalendarOpen(true)}
            style={[styles.streakOrb, { backgroundColor: colors.surface }]}
            accessibilityRole="button"
            accessibilityLabel={t("home.streakA11y", {
              count: streak.currentStreak,
              days: getStreakWeek(activity).filter((day) => day.filled)
                .length,
            })}
          >
            <Ionicons name="flame" size={15} color={colors.streakFlame} />
            <Text style={[styles.streakCount, { color: colors.streakFlame }]}>
              {streak.currentStreak}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push(ROUTES.settings)}
            style={[styles.gearOrb, { backgroundColor: colors.surface }]}
            accessibilityRole="button"
            accessibilityLabel={t("settings.title")}
          >
            <Ionicons name="settings-outline" size={22} color={colors.brandText} />
          </Pressable>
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
                ? "rgba(255,255,255,0.72)"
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
        activity={activity}
        streakDays={streak.currentStreak}
        longestStreak={streak.longestStreak}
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
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  streakCount: {
    fontFamily: "PlayfairDisplay_700Bold",
    fontSize: 14,
    fontWeight: "700",
  },
  gearOrb: {
    width: 40,
    height: 40,
    borderRadius: 20,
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

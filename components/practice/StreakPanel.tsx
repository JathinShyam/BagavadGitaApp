import React, { useMemo } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Text } from "@/components/ui/AppText";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTranslation } from "@/hooks/useTranslation";
import { WEEKDAY_INITIALS, tracking } from "@/lib/i18n";
import { getLocalDateKey } from "@/lib/date-keys";
import { getStreakWeek } from "@/lib/streak";
import { getCoveredVerseCount } from "@/lib/verse-progress";

const STREAK_FLAME = require("../../assets/images/streak-logo.png");

/** Full streak view: hero flame ring, Days Streak, week row and stats box. */
export function StreakPanel() {
  const { colors, isDark, isGlass } = useAppTheme();
  const { uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const { activity, streak, progress } = useReadingProgress();
  const weekdays = WEEKDAY_INITIALS[uiLanguage];
  const todayKey = getLocalDateKey();
  const week = useMemo(() => getStreakWeek(activity), [activity]);

  const stats = useMemo(() => {
    let verses = 0;
    let chapters = 0;
    for (const [chapterId, chapterProgress] of Object.entries(progress)) {
      const total = chapterProgress.totalVerses || 0;
      verses += getCoveredVerseCount(
        Number(chapterId),
        chapterProgress.versesRead,
        total
      );
      if (chapterProgress.isComplete) chapters += 1;
    }
    const days = Object.values(activity).filter((count) => count > 0).length;
    return { days, verses, chapters };
  }, [activity, progress]);

  const streakDays = streak.currentStreak;
  const rows = [
    { label: t("calendar.statDays"), value: stats.days },
    { label: t("calendar.statVerses"), value: stats.verses },
    { label: t("calendar.statChapters"), value: stats.chapters },
    { label: t("calendar.statBest"), value: streak.longestStreak },
  ];

  return (
    <View style={styles.panel}>
      <View style={styles.content}>
        <View style={styles.heroWrap}>
          <View style={[styles.heroRing, { borderColor: colors.outline + "2E" }]}>
            <Image
              source={STREAK_FLAME}
              style={[
                styles.heroFlame,
                { opacity: streakDays > 0 ? 1 : 0.42 },
              ]}
              resizeMode="contain"
              accessible={false}
            />
          </View>
          <Text
            maxFontSizeMultiplier={1.1}
            style={[
              styles.heroNumber,
              {
                color: isDark ? colors.text : "#202938",
                letterSpacing: tracking(uiLanguage, -2),
              },
            ]}
          >
            {streakDays}
          </Text>
        </View>

        <Text
          style={[styles.streakTitle, { color: colors.text, fontWeight: "700" }]}
        >
          {t("calendar.weekStreak")}
        </Text>
        <Text style={[styles.streakSubtitle, { color: colors.textMuted }]}>
          {streakDays > 0
            ? t("calendar.weekStreakSubtitle")
            : t("streak.beginAgain")}
        </Text>

        <View style={styles.weekRow}>
          {week.map((day, index) => {
            const dayNumber = Number(day.key.slice(8));
            const future = day.key > todayKey;
            return (
              <View key={day.key} style={styles.weekCol}>
                <Text
                  style={[
                    styles.weekDow,
                    {
                      color: colors.textMuted,
                      letterSpacing: tracking(uiLanguage, 0.4),
                    },
                  ]}
                >
                  {weekdays[index]}
                </Text>
                {day.filled ? (
                  <View
                    style={[
                      styles.weekDoneRing,
                      { borderColor: colors.brand },
                    ]}
                  >
                    <View
                      style={[
                        styles.weekDoneInner,
                        {
                          backgroundColor: colors.brand + "22",
                          borderColor: colors.brand + "33",
                        },
                      ]}
                    >
                      <Ionicons
                        name="flame"
                        size={15}
                        color={colors.brand}
                      />
                    </View>
                  </View>
                ) : (
                  <View style={styles.weekEmpty}>
                    <Text
                      style={[
                        styles.weekDayNum,
                        {
                          color: day.today ? colors.text : colors.textMuted,
                          opacity: future ? 0.5 : 1,
                          fontWeight: day.today ? "800" : "600",
                        },
                      ]}
                    >
                      {dayNumber}
                    </Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <View
          style={[
            styles.statsCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.outline + "22",
            },
          ]}
        >
          <Text style={[styles.statsTitle, { color: colors.textMuted }]}>
            {t("calendar.yourStats")}
          </Text>
          <View
            style={[
              styles.statsInner,
              {
                backgroundColor: isGlass ? colors.background : colors.raised,
                borderColor: colors.outline + "26",
              },
            ]}
          >
            <View style={styles.statsRow}>
              {rows.map((stat, index) => (
                <React.Fragment key={stat.label}>
                  <View style={styles.statCol}>
                    <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                      {stat.label}
                    </Text>
                    <Text style={[styles.statValue, { color: colors.text }]}>
                      {stat.value}
                    </Text>
                  </View>
                  {index < rows.length - 1 ? (
                    <View
                      style={[
                        styles.statDivider,
                        { backgroundColor: colors.outline + "2E" },
                      ]}
                    />
                  ) : null}
                </React.Fragment>
              ))}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: "relative",
  },
  content: {
    paddingHorizontal: 22,
    alignItems: "stretch",
  },
  heroWrap: {
    alignItems: "center",
    marginTop: 4,
  },
  heroRing: {
    width: 156,
    height: 156,
    borderRadius: 78,
    borderWidth: 1.2,
    alignItems: "center",
    justifyContent: "center",
  },
  heroFlame: {
    width: 102,
    height: 102,
  },
  heroNumber: {
    fontSize: 80,
    lineHeight: 86,
    fontWeight: "700",
    marginTop: -50,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  streakTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 2,
  },
  streakSubtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 3,
  },
  weekRow: {
    flexDirection: "row",
    marginTop: 22,
  },
  weekCol: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  weekDow: {
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 14,
  },
  weekDoneRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    borderBottomColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  weekDoneInner: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  weekEmpty: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  weekDayNum: {
    fontSize: 12.5,
    fontVariant: ["tabular-nums"],
  },
  statsCard: {
    marginTop: 22,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 11,
    paddingBottom: 7,
    paddingHorizontal: 8,
  },
  statsTitle: {
    fontSize: 12.5,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 8,
  },
  statsInner: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 17,
    paddingHorizontal: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  statCol: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  statDivider: {
    width: 1,
    height: 32,
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    textAlign: "center",
  },
  statValue: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: "800",
    marginTop: 5,
    fontVariant: ["tabular-nums"],
  },
});

export default StreakPanel;

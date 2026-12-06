import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import { ScreenShell, SCREEN_BOTTOM_PADDING } from "@/components/layout/ScreenShell";
import { useAppTheme } from "@/hooks/useAppTheme";
import { glassRuleHairline, glassRuleStrong, uiBold } from "@/theme/design-tokens";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { tracking } from "@/lib/i18n";
import { getDisplayFont } from "@/lib/display-font";
import {
  getPathDayTitle,
  getPathDescription,
  getPathTitle,
  getReadingPathById,
} from "@/data/reading-paths";
import {
  getActivePath,
  getNextIncompleteDay,
  getPathProgress,
  isPathDayUnlocked,
  resumePath,
  setActivePath,
  type ActiveReadingPath,
} from "@/lib/reading-paths";
import { ROUTES } from "@/constants/routes";
import { getRouteParam } from "@/lib/route-params";

export default function PathDetailScreen() {
  const { pathId } = useLocalSearchParams<{ pathId: string }>();
  const { colors, isGlass } = useAppTheme();
  const { language, uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const path = getReadingPathById(getRouteParam(pathId));
  const [active, setActive] = useState<ActiveReadingPath | null>(null);
  const [progress, setProgress] = useState<ActiveReadingPath | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!path) return;
      Promise.all([getActivePath(), getPathProgress(path.id)])
        .then(([current, saved]) => {
          setActive(current);
          setProgress(saved);
        })
        .catch(() => {});
    }, [path])
  );

  if (!path) {
    return (
      <ScreenShell>
        <View style={styles.notFound}>
          <Text style={{ color: colors.text }}>{t("paths.notFound")}</Text>
        </View>
      </ScreenShell>
    );
  }

  const state = progress ?? (active?.pathId === path.id ? active : null);
  const isThisActive = active?.pathId === path.id;
  const nextDay = state
    ? getNextIncompleteDay(path, state) ?? path.days[path.days.length - 1]
    : path.days[0];

  const openDay = async (dayIndex: number) => {
    const day = path.days[dayIndex];
    if (!day) return;
    haptics.medium();
    if (!isThisActive) {
      if (state?.pausedAt) await resumePath(path.id);
      else await setActivePath(path.id);
    }
    const verseId = day.verseIds[0];
    if (verseId) router.push(ROUTES.verse(verseId));
  };

  return (
    <ScreenShell>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          onPress={() => router.back()}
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
          <Text style={[styles.backText, { color: colors.text }]}>← {t("common.back")}</Text>
        </Pressable>

        <Text
          style={[
            styles.title,
            { color: colors.text, fontFamily: getDisplayFont(language, "bold") },
          ]}
        >
          {getPathTitle(path, language)}
        </Text>
        <Text style={[styles.description, { color: colors.textMuted }]}>
          {getPathDescription(path, language)}
        </Text>

        {nextDay ? (
          <View
            style={[
              styles.todayCard,
              isGlass && styles.glassTodayCard,
              {
                backgroundColor: isGlass
                  ? "rgba(255,255,255,0.32)"
                  : colors.surface,
                borderLeftColor: colors.streakFlame,
              },
            ]}
          >
            <Text
              style={[
                styles.kicker,
                { color: colors.streakFlame, letterSpacing: tracking(uiLanguage, 0.7) },
              ]}
            >
              {t("paths.today", {
                day: nextDay.day,
                total: path.days.length,
              })}
            </Text>
            <Text
              style={[
                styles.todayTitle,
                { color: colors.text, fontFamily: getDisplayFont(language, "bold") },
              ]}
            >
              {getPathDayTitle(nextDay, language)}
            </Text>
            <Pressable
              onPress={() => openDay(path.days.indexOf(nextDay))}
              style={[styles.cta, { backgroundColor: colors.brandText }]}
              accessibilityRole="button"
            >
              <Text style={[styles.ctaText, { color: colors.onPrimary }]}>
                {t("paths.openDay", {
                  day: nextDay.day,
                  verses: nextDay.verseIds
                    .map((id) => id.replace("-", "."))
                    .join(" & "),
                })}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.list}>
          {path.days.map((day) => {
            const completed = state?.completedDayIds.includes(day.id) ?? false;
            const unlocked = state
              ? isPathDayUnlocked(state, day.day)
              : day.day === 1;
            const current = !completed && nextDay?.id === day.id && unlocked;
            const status = completed
              ? t("paths.done")
              : current
                ? t("paths.now")
                : unlocked
                  ? t("common.open")
                  : t("paths.locked");
            return (
              <Pressable
                key={day.id}
                onPress={() => {
                  if (unlocked) openDay(path.days.indexOf(day));
                }}
                style={[
                  styles.dayRow,
                  {
                    borderBottomColor: isGlass
                      ? glassRuleHairline
                      : colors.outline + "47",
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ disabled: !unlocked, selected: current }}
              >
                <Text
                  style={[
                    styles.dayNumeral,
                    {
                      color: completed
                        ? colors.brandText
                        : current
                          ? colors.streakFlame
                          : colors.brandText,
                      fontFamily: getDisplayFont(language, "bold"),
                    },
                  ]}
                >
                  {completed ? "✓" : day.day}
                </Text>
                <View style={styles.dayBody}>
                  <Text
                    style={[
                      styles.dayTitle,
                      { color: colors.text, fontFamily: getDisplayFont(language, "semi") },
                    ]}
                  >
                    {t("paths.dayTitle", {
                      day: day.day,
                      title: getPathDayTitle(day, language),
                    })}
                  </Text>
                  <Text style={[styles.dayVerses, { color: colors.textMuted }]}>
                    {t("paths.verses", {
                      verses: day.verseIds
                        .map((id) => id.replace("-", "."))
                        .join(", "),
                    })}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.dayStatus,
                    { color: current ? colors.streakFlame : colors.brandText },
                  ]}
                >
                  {status}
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
    marginBottom: 8,
  },
  backText: {
    fontSize: 11,
    ...uiBold,
  },
  title: {
    fontSize: 23,
    fontWeight: "700",
    marginTop: 10,
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
    marginBottom: 14,
  },
  todayCard: {
    padding: 14,
    borderLeftWidth: 4,
    marginBottom: 16,
  },
  glassTodayCard: {
    borderWidth: 1,
    borderRightColor: "rgba(255,255,255,0.8)",
    borderTopColor: "rgba(255,255,255,0.8)",
    borderBottomColor: "rgba(255,255,255,0.8)",
    borderRadius: 16,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "700",
  },
  todayTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 4,
    marginBottom: 8,
  },
  cta: {
    minHeight: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: {
    fontFamily: "PlayfairDisplay_700Bold",
    fontSize: 14,
    fontWeight: "700",
  },
  list: {
    flexDirection: "column",
  },
  dayRow: {
    minHeight: 58,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 2,
  },
  dayNumeral: {
    width: 28,
    fontSize: 16,
    fontWeight: "700",
  },
  dayBody: {
    flex: 1,
    minWidth: 0,
  },
  dayTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  dayVerses: {
    fontSize: 12,
    marginTop: 2,
  },
  dayStatus: {
    fontSize: 11,
    fontWeight: "700",
  },
});

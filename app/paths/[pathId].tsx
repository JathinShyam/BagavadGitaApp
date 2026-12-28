import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  ScreenShell,
  SCREEN_BOTTOM_PADDING,
} from "@/components/layout/ScreenShell";
import { BackPill } from "@/components/ui/BackPill";
import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import {
  GlassTokens,
  Radius,
  Spacing,
  Type,
  glassRuleHairline,
} from "@/theme/design-tokens";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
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
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
      <ScreenShell showTopBar={false}>
        <View style={styles.notFound}>
          <BackPill />
          <Text style={[styles.notFoundText, { color: colors.textMuted }]}>
            {t("paths.notFound")}
          </Text>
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
    <ScreenShell showTopBar={false}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + SCREEN_BOTTOM_PADDING },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <BackPill />
        </View>

        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            { color: colors.text, fontWeight: "700" },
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
              {
                backgroundColor: isGlass
                  ? GlassTokens.surfaceSoft
                  : colors.surface,
                borderColor: isGlass ? GlassTokens.border : colors.outline + "55",
              },
            ]}
          >
            <Text style={[styles.kicker, { color: colors.streakFlame }]}>
              {t("paths.today", {
                day: nextDay.day,
                total: path.days.length,
              })}
            </Text>
            <Text
              style={[
                styles.todayTitle,
                { color: colors.text, fontWeight: "700" },
              ]}
            >
              {getPathDayTitle(nextDay, language)}
            </Text>
            <PressableScale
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
              <Ionicons
                name="arrow-forward"
                size={18}
                color={colors.onPrimary}
                accessible={false}
              />
            </PressableScale>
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
              <PressableScale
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
                    opacity: unlocked ? 1 : 0.5,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ disabled: !unlocked, selected: current }}
              >
                {completed ? (
                  <View style={styles.dayNumeral}>
                    <Ionicons
                      name="checkmark"
                      size={18}
                      color={colors.brandText}
                      accessible={false}
                    />
                  </View>
                ) : (
                  <Text
                    style={[
                      styles.dayNumeral,
                      {
                        color: current ? colors.streakFlame : colors.brandText,
                        fontWeight: "700",
                      },
                    ]}
                  >
                    {day.day}
                  </Text>
                )}
                <View style={styles.dayBody}>
                  <Text
                    style={[
                      styles.dayTitle,
                      { color: colors.text, fontWeight: "600" },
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
              </PressableScale>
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
  },
  headerRow: {
    minHeight: 44,
    justifyContent: "center",
    marginBottom: 8,
  },
  notFound: {
    padding: 24,
    gap: 16,
  },
  notFoundText: {
    ...Type.body,
  },
  title: {
    ...Type.title,
    marginTop: 4,
  },
  description: {
    ...Type.bodySm,
    marginTop: 4,
    marginBottom: 14,
  },
  todayCard: {
    padding: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    marginBottom: 16,
  },
  kicker: {
    ...Type.caption,
    fontSize: 12,
  },
  todayTitle: {
    ...Type.heading,
    marginTop: 4,
    marginBottom: 10,
  },
  cta: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ctaText: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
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
    textAlign: "center",
    alignItems: "center",
    justifyContent: "center",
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
    ...Type.caption,
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  dayStatus: {
    ...Type.caption,
    fontSize: 12,
  },
});

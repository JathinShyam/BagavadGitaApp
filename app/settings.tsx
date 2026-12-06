import { useCallback, useEffect, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from "react-native";
import { Text } from "react-native-paper";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { useTheme } from "@/context/theme-context";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useVerseNavMode } from "@/hooks/useVerseNavMode";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useTranslation } from "@/hooks/useTranslation";
import { useAppTheme } from "@/hooks/useAppTheme";
import { glassRuleStrong, uiBold } from "@/theme/design-tokens";
import { haptics } from "@/lib/haptics";
import { getDisplayFont } from "@/lib/display-font";
import { INTL_LOCALES, tracking } from "@/lib/i18n";
import { CONTENT_LANGUAGES } from "@/constants/languages";
import { ROUTES } from "@/constants/routes";
import {
  getStoredPreferences,
  requestNotificationPermissions,
  scheduleNextDailyVerseNotification,
  setStoredPreferences,
} from "@/lib/daily-verse-notifications";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateForTime(time: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(
    2020,
    0,
    1,
    Number.isFinite(hours) ? hours : 8,
    Number.isFinite(minutes) ? minutes : 0
  );
}

export default function SettingsSheet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, setTheme } = useTheme();
  const { colors, isGlass } = useAppTheme();
  const { language, uiLanguage, setLanguage, setUiLanguage } =
    useContentLanguage();
  const { dailyGoal, setDailyGoal } = useReadingProgress();
  const { mode: navMode, setMode: setNavMode } = useVerseNavMode();
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const [time, setTime] = useState("08:00");
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  useEffect(() => {
    getStoredPreferences()
      .then((prefs) => {
        setTime(prefs.time);
        setNotificationsEnabled(prefs.enabled);
      })
      .catch(() => {});
  }, []);

  const sheetTranslate = useSharedValue(reducedMotion ? 0 : 720);
  const dimOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const closingRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) {
      sheetTranslate.value = 0;
      dimOpacity.value = 1;
      return;
    }
    sheetTranslate.value = withTiming(0, {
      duration: 300,
      easing: Easing.out(Easing.cubic),
    });
    dimOpacity.value = withTiming(1, { duration: 200 });
  }, [dimOpacity, reducedMotion, sheetTranslate]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslate.value }],
  }));
  const dimStyle = useAnimatedStyle(() => ({
    opacity: dimOpacity.value,
  }));

  const finishClose = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(ROUTES.home);
  }, [router]);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    haptics.selection();
    if (reducedMotion) {
      finishClose();
      return;
    }
    dimOpacity.value = withTiming(0, { duration: 180 });
    sheetTranslate.value = withTiming(760, { duration: 220 }, (finished) => {
      if (finished) runOnJS(finishClose)();
    });
  }, [dimOpacity, finishClose, reducedMotion, sheetTranslate]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close]);


  const formattedTime = dateForTime(time)
    .toLocaleTimeString(INTL_LOCALES[uiLanguage], {
      hour: "numeric",
      minute: "2-digit",
    })
    .toUpperCase();

  const changeTime = async (next: Date) => {
    const nextTime = `${pad(next.getHours())}:${pad(next.getMinutes())}`;
    setTime(nextTime);
    let enabled = notificationsEnabled;
    if (!enabled) {
      enabled = await requestNotificationPermissions();
      setNotificationsEnabled(enabled);
    }
    await setStoredPreferences(enabled, nextTime);
    if (enabled) {
      await scheduleNextDailyVerseNotification().catch(() => {});
    }
  };

  const cycleGoal = () => {
    haptics.selection();
    const next = dailyGoal === 1 ? 3 : dailyGoal === 3 ? 5 : 1;
    setDailyGoal(next);
  };

  const themes = [
    { key: "light" as const, label: t("theme.light") },
    { key: "dark" as const, label: t("theme.dark") },
    { key: "system" as const, label: t("theme.system") },
    { key: "glass" as const, label: t("theme.glass") },
  ];

  return (
    <View
      style={styles.backdrop}
      accessibilityViewIsModal
      role="dialog"
      aria-modal
      aria-label={t("settings.title")}
    >
      <StatusBar barStyle="light-content" />
      <Animated.View
        pointerEvents="none"
        style={[styles.dim, dimStyle]}
      />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={close}
        accessible={false}
        tabIndex={-1}
      />
      <Animated.View
        style={[
          styles.sheet,
          isGlass && styles.glassSheet,
          {
            backgroundColor: isGlass ? "#E8EDE7" : colors.raised,
            paddingBottom: Math.max(insets.bottom, 20) + 12,
          },
          sheetStyle,
        ]}
      >
        {isGlass ? (
          <BlurView
            pointerEvents="none"
            intensity={30}
            tint="default"
            blurMethod="none"
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {isGlass ? (
          <>
            <LinearGradient
              pointerEvents="none"
              colors={[
                "rgba(255,255,255,0.38)",
                "rgba(196,228,222,0.22)",
                "rgba(255,238,226,0.12)",
              ]}
              locations={[0, 0.45, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <LinearGradient
              pointerEvents="none"
              colors={[
                "rgba(255,255,255,0)",
                "rgba(255,255,255,0.32)",
                "rgba(255,255,255,0)",
              ]}
              locations={[0.18, 0.5, 0.82]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : null}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
        >
        <View style={styles.sheetTop}>
          <View>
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
              {t("settings.appSettings")}
            </Text>
            <Text
              accessibilityRole="header"
              style={[
                styles.title,
                { color: colors.text, fontFamily: getDisplayFont(uiLanguage, "bold") },
              ]}
            >
              {t("settings.title")}
            </Text>
          </View>
          <Pressable
            onPress={close}
            style={[
              styles.done,
              {
                borderColor: isGlass
                  ? glassRuleStrong
                  : colors.outline + "55",
                backgroundColor: isGlass
                  ? "rgba(255,255,255,0.16)"
                  : "transparent",
              },
            ]}
            accessibilityRole="button"
          >
            <Text style={{ color: colors.text, fontSize: 11, ...uiBold }}>
              {t("common.done")} ✓
            </Text>
          </Pressable>
        </View>

          <SectionTitle>{t("settings.verseNavigation")}</SectionTitle>
          <View style={styles.row}>
            <View style={styles.rowCopy}>
              <Text style={[styles.label, { color: colors.text }]}>
                {t("settings.navHowLabel")}
              </Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                {navMode === "horizontal"
                  ? t("settings.navHowSubH")
                  : t("settings.navHowSubV")}
              </Text>
            </View>
            <View style={styles.chipRow}>
              <Chip
                label={t("settings.leftRight")}
                selected={navMode === "horizontal"}
                onPress={() => {
                  haptics.selection();
                  setNavMode("horizontal");
                }}
              />
              <Chip
                label={t("settings.vertical")}
                selected={navMode === "vertical"}
                onPress={() => {
                  haptics.selection();
                  setNavMode("vertical");
                }}
              />
            </View>
          </View>

          <SectionTitle>{t("settings.dailyPractice")}</SectionTitle>
          <Pressable
            style={styles.row}
            onPress={() => setShowTimePicker(true)}
            accessibilityRole="button"
            accessibilityLabel={`${t("settings.morningBellLabel")}, ${formattedTime}`}
          >
            <View style={styles.rowCopy}>
              <Text style={[styles.label, { color: colors.text }]}>
                {t("settings.morningBellLabel")}
              </Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                {t("settings.morningBellSub")}
              </Text>
            </View>
            <Text style={[styles.value, { color: colors.brandText }]}>
              {formattedTime}
            </Text>
          </Pressable>
          <Pressable
            style={styles.row}
            onPress={cycleGoal}
            accessibilityRole="button"
            accessibilityLabel={`${t("settings.dailyGoalLabel")}, ${dailyGoal} / ${t("settings.day")}`}
          >
            <View style={styles.rowCopy}>
              <Text style={[styles.label, { color: colors.text }]}>
                {t("settings.dailyGoalLabel")}
              </Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                {t("settings.dailyGoalSub")}
              </Text>
            </View>
            <Text style={[styles.value, { color: colors.brandText }]}>
              {dailyGoal} / {t("settings.day")}
            </Text>
          </Pressable>

          <SectionTitle>{t("settings.appearanceLanguage")}</SectionTitle>
          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.text }]}>
              {t("settings.theme")}
            </Text>
            <View style={styles.chipRow}>
              {themes.map((item) => (
                <Chip
                  key={item.key}
                  label={item.label}
                  selected={theme === item.key}
                  onPress={() => {
                    haptics.selection();
                    setTheme(item.key);
                  }}
                />
              ))}
            </View>
          </View>
          <View style={[styles.row, styles.rowTop]}>
            <View style={styles.rowCopy}>
              <Text style={[styles.label, { color: colors.text }]}>
                {t("settings.headingsLanguage")}
              </Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                {t("settings.headingsLanguageBody")}
              </Text>
            </View>
            <View style={styles.chipRowWrap}>
              {CONTENT_LANGUAGES.map((item) => (
                <Chip
                  key={item.code}
                  label={item.nativeLabel}
                  selected={uiLanguage === item.code}
                  onPress={() => setUiLanguage(item.code)}
                />
              ))}
            </View>
          </View>
          <View style={[styles.row, styles.rowTop]}>
            <View style={styles.rowCopy}>
              <Text style={[styles.label, { color: colors.text }]}>
                {t("settings.contentLanguage")}
              </Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                {t("settings.contentLanguageBody")}
              </Text>
            </View>
            <View style={styles.chipRowWrap}>
              {CONTENT_LANGUAGES.map((item) => (
                <Chip
                  key={item.code}
                  label={item.nativeLabel}
                  selected={language === item.code}
                  onPress={() => setLanguage(item.code)}
                />
              ))}
            </View>
          </View>

          <View
            style={[
              styles.covenant,
              { backgroundColor: colors.surface, borderLeftColor: colors.brandText },
            ]}
          >
            <Text style={[styles.covenantTitle, { color: colors.brandText }]}>
              {t("settings.offlineCovenantTitle")}
            </Text>
            <Text style={[styles.covenantBody, { color: colors.textMuted }]}>
              {t("settings.offlineCovenantBody")}
            </Text>
          </View>
        </ScrollView>
      </Animated.View>

      {showTimePicker ? (
        <Modal transparent animationType="fade" onRequestClose={() => setShowTimePicker(false)}>
          <View style={styles.timeBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setShowTimePicker(false)}
              accessibilityLabel={t("common.close")}
            />
            <View style={[styles.timeCard, { backgroundColor: colors.raised }]}>
              <DateTimePicker
                value={dateForTime(time)}
                mode="time"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(event, next) => {
                  if (Platform.OS !== "ios") setShowTimePicker(false);
                  if (event.type === "dismissed" || !next) return;
                  void changeTime(next);
                }}
              />
              {Platform.OS === "ios" ? (
                <Pressable
                  onPress={() => setShowTimePicker(false)}
                  style={[styles.timeDone, { backgroundColor: colors.brandText }]}
                >
                  <Text style={{ color: colors.onPrimary, fontWeight: "700" }}>
                    {t("common.done")}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  const { uiLanguage } = useContentLanguage();
  return (
    <Text
      style={[
        styles.sectionTitle,
        {
          color: colors.brandText,
          fontFamily: getDisplayFont(uiLanguage, "bold"),
          letterSpacing: tracking(uiLanguage, 0.4),
          textTransform: uiLanguage === "en" ? "uppercase" : "none",
        },
      ]}
    >
      {children}
    </Text>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  const { colors, isGlass } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: selected
            ? colors.brandText
            : isGlass
              ? glassRuleStrong
              : colors.outline + "55",
          backgroundColor: selected
            ? colors.brandText
            : isGlass
              ? "rgba(255,255,255,0.18)"
              : colors.surface,
        },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      aria-pressed={!!selected}
    >
      <Text
        style={[
          styles.chipText,
          { color: selected ? colors.onPrimary : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "transparent",
    justifyContent: "flex-end",
  },
  dim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  sheet: {
    height: "84%",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  glassSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: "rgba(255,255,255,0.9)",
    shadowColor: "#31433E",
    shadowOffset: { width: 0, height: -18 },
    shadowOpacity: 0.2,
    shadowRadius: 44,
    elevation: 16,
    overflow: "hidden",
  },
  sheetTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 10,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
  },
  title: {
    fontSize: 21,
    fontWeight: "700",
    marginTop: 2,
  },
  done: {
    minHeight: 30,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 14,
    marginBottom: 4,
    paddingBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(184,134,11,0.28)",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(184,134,11,0.28)",
    gap: 10,
  },
  rowTop: {
    alignItems: "flex-start",
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    fontSize: 14,
    ...uiBold,
  },
  sub: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 1,
  },
  value: {
    fontSize: 14,
    fontWeight: "700",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 4,
    maxWidth: "70%",
  },
  chipRowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 4,
    maxWidth: "58%",
  },
  chip: {
    minHeight: 28,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: {
    fontSize: 11,
    ...uiBold,
  },
  covenant: {
    marginTop: 14,
    padding: 12,
    borderLeftWidth: 2,
  },
  covenantTitle: {
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 2,
  },
  covenantBody: {
    fontSize: 12,
    lineHeight: 18,
  },
  timeBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: 20,
  },
  timeCard: {
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
  },
  timeDone: {
    marginTop: 8,
    minHeight: 40,
    minWidth: 120,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});

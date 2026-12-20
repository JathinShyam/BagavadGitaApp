import React, { useMemo, useRef, useState } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  Image,
  Alert,
  Linking,
  NativeSyntheticEvent,
  NativeScrollEvent,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/components/ui/AppText";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import Animated, {
  type SharedValue,
  FadeIn,
  useSharedValue,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";

import { haptics } from "@/lib/haptics";
import { SelectableChip } from "@/components/ui/SelectableChip";
import { PressableScale } from "@/components/ui/PressableScale";
import { GlassGradientBackdrop } from "@/components/ui/GlassGradientBackdrop";
import { useAppTheme } from "@/hooks/useAppTheme";
import { Radius, Type } from "@/theme/design-tokens";
import { ROUTES } from "@/constants/routes";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { CONTENT_LANGUAGES, getAppTitle } from "@/constants/languages";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTranslation } from "@/hooks/useTranslation";
import { getLanguageLabel, INTL_LOCALES, type Translator } from "@/lib/i18n";
import {
  requestNotificationPermissions,
  scheduleNextDailyVerseNotification,
  setStoredPreferences,
} from "@/lib/daily-verse-notifications";

const ORNAMENT = require("../assets/images/ornament-lotus-divider.png");

const REMINDER_TIMES = ["07:00", "08:00", "09:00"] as const;

function PaginationDot({
  index,
  scrollX,
  color,
  width,
}: {
  index: number;
  scrollX: SharedValue<number>;
  color: string;
  width: number;
}) {
  const dotAnimatedStyle = useAnimatedStyle(() => {
    const inputRange = [
      (index - 1) * width,
      index * width,
      (index + 1) * width,
    ];
    const scaleX = interpolate(
      scrollX.get(),
      inputRange,
      [1, 3, 1],
      Extrapolation.CLAMP
    );
    const opacity = interpolate(
      scrollX.get(),
      inputRange,
      [0.35, 1, 0.35],
      Extrapolation.CLAMP
    );
    return { transform: [{ scaleX }], opacity };
  });

  return (
    <Animated.View
      style={[styles.paginationDot, { backgroundColor: color }, dotAnimatedStyle]}
    />
  );
}

interface OnboardingSlide {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  description: string;
  kind?: "standard" | "language" | "reminder";
}

function getSlides(t: Translator): OnboardingSlide[] {
  return [
    {
      id: "1",
      icon: "book",
      title: t("onboarding.welcomeTitle"),
      subtitle: t("onboarding.welcomeSubtitle"),
      description: t("onboarding.welcomeBody"),
      kind: "language",
    },
    {
      id: "2",
      icon: "library",
      title: t("onboarding.chaptersTitle"),
      subtitle: t("onboarding.chaptersSubtitle"),
      description: t("onboarding.chaptersBody"),
    },
    {
      id: "3",
      icon: "bookmark",
      title: t("onboarding.saveTitle"),
      subtitle: t("onboarding.saveSubtitle"),
      description: t("onboarding.saveBody"),
    },
    {
      id: "4",
      icon: "headset",
      title: t("onboarding.listenTitle"),
      subtitle: t("onboarding.listenSubtitle"),
      description: t("onboarding.listenBody"),
    },
    {
      id: "5",
      icon: "notifications",
      title: t("onboarding.reminderTitle"),
      subtitle: t("onboarding.reminderSubtitle"),
      description: t("onboarding.reminderBody"),
      kind: "reminder",
    },
  ];
}

function formatChipLabel(time: string, locale: string): string {
  const [h, m] = time.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  // Locale-aware so the first screen doesn't read "8:00 AM" in Telugu.
  return d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
}

export default function OnboardingScreen() {
  const { colors } = useAppTheme();
  const { language, setLanguage, uiLanguage, setUiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const { dailyGoal, setDailyGoal } = useReadingProgress();
  const slides = useMemo(() => getSlides(t), [t]);
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const [currentIndex, setCurrentIndex] = useState(0);
  // Horizontal lists don't stretch items to full height on web; size slides
  // from the list's measured height so content stays vertically centred.
  const [listHeight, setListHeight] = useState<number | undefined>(undefined);
  const [reminderTime, setReminderTime] = useState<string>("08:00");
  const [enablingReminder, setEnablingReminder] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useSharedValue(0);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollX.set(event.nativeEvent.contentOffset.x);
    const index = Math.round(event.nativeEvent.contentOffset.x / screenWidth);
    if (index !== currentIndex) {
      setCurrentIndex(index);
    }
  };

  const goToNextSlide = () => {
    if (currentIndex >= slides.length - 1) return;
    haptics.selection();
    const nextIndex = currentIndex + 1;
    flatListRef.current?.scrollToOffset({
      offset: nextIndex * screenWidth,
      animated: true,
    });
    setCurrentIndex(nextIndex);
  };

  const completeOnboarding = async () => {
    try {
      haptics.success();
      await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, "true");
      router.replace(ROUTES.mainTabs);
    } catch (error) {
      console.error("Error completing onboarding:", error);
      router.replace(ROUTES.mainTabs);
    }
  };

  const enableReminderAndFinish = async () => {
    setEnablingReminder(true);
    try {
      const granted = await requestNotificationPermissions();
      if (granted) {
        await setStoredPreferences(true, reminderTime);
        await scheduleNextDailyVerseNotification();
      } else {
        await setStoredPreferences(false, reminderTime);
        // Settings explains a denial; the first-run ask must too (review
        // finding P1), otherwise the tap appears to do nothing.
        Alert.alert(
          t("settings.notificationsDisabledTitle"),
          t("settings.notificationsDisabledBody"),
          [
            { text: t("common.cancel"), style: "cancel" },
            {
              text: t("settings.openSystemSettings"),
              onPress: () => Linking.openSettings().catch(() => {}),
            },
          ]
        );
      }
    } catch (error) {
      console.error("Failed to enable daily reminder:", error);
    } finally {
      setEnablingReminder(false);
      await completeOnboarding();
    }
  };

  const skipReminderAndFinish = async () => {
    try {
      await setStoredPreferences(false, reminderTime);
    } catch {}
    await completeOnboarding();
  };

  const skipOnboarding = async () => {
    await completeOnboarding();
  };

  const isReminderSlide = slides[currentIndex]?.kind === "reminder";

  const renderSlide = ({ item }: { item: OnboardingSlide; index: number }) => {
    const isLanguageSlide = item.kind === "language";

    return (
      <View style={[styles.slide, { width: screenWidth, height: listHeight }]}>
        {isLanguageSlide ? (
          <View style={styles.languageHeader}>
            <Image source={ORNAMENT} style={styles.languageOrnament} resizeMode="contain" />
            <Text
              style={[
                styles.languageTitle,
                { color: colors.brandText, fontWeight: "700" },
              ]}
            >
              {getAppTitle(uiLanguage)}
            </Text>
            <Text style={[styles.languageBody, { color: colors.textMuted }]}>
              {t("onboarding.firstRunBody")}
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.iconContainer,
              {
                backgroundColor: colors.surface,
                borderColor: colors.outline + "47",
              },
            ]}
          >
            <Ionicons
              name={item.icon}
              size={36}
              color={colors.brandText}
              accessible={false}
            />
          </View>
        )}

        <View style={styles.textContainer}>
          {!isLanguageSlide && (
            <>
              <Text
                style={[
                  styles.title,
                  { color: colors.text, fontWeight: "700" },
                ]}
              >
                {item.title}
              </Text>
              <Text style={[styles.subtitle, { color: colors.brandText }]}>
                {item.subtitle}
              </Text>
              <Text style={[styles.description, { color: colors.textMuted }]}>
                {item.description}
              </Text>
            </>
          )}

          {item.kind === "language" && (
            <View style={styles.languageGrid}>
              {CONTENT_LANGUAGES.map((opt) => (
                <View key={opt.code} style={styles.languageChipWrap}>
                  <SelectableChip
                    label={opt.nativeLabel}
                    selected={language === opt.code}
                    onPressIn={haptics.light}
                    onPress={async () => {
                      haptics.selection();
                      await Promise.all([
                        setLanguage(opt.code),
                        setUiLanguage(opt.code),
                      ]);
                    }}
                    accessibilityRole="radio"
                    accessibilityLabel={getLanguageLabel(opt.code, uiLanguage)}
                    containerStyle={styles.languageChip}
                    labelStyle={styles.timeChipText}
                    palette={{
                      idleBackground: colors.background,
                      activeBackground: colors.brandText,
                      idleBorder: colors.outline + "55",
                      activeBorder: colors.brandText,
                      idleText: colors.text,
                      activeText: colors.onPrimary,
                    }}
                  />
                </View>
              ))}
            </View>
          )}

          {item.kind === "reminder" && (
            <>
              <View style={styles.timeChips}>
                {REMINDER_TIMES.map((time) => (
                  <SelectableChip
                    key={time}
                    label={formatChipLabel(time, INTL_LOCALES[uiLanguage])}
                    selected={reminderTime === time}
                    onPressIn={haptics.light}
                    onPress={() => {
                      haptics.selection();
                      setReminderTime(time);
                    }}
                    accessibilityRole="radio"
                    containerStyle={styles.timeChip}
                    labelStyle={styles.timeChipText}
                    palette={{
                      idleBackground: colors.background,
                      activeBackground: colors.brandText,
                      idleBorder: colors.outline + "55",
                      activeBorder: colors.brandText,
                      idleText: colors.textMuted,
                      activeText: colors.onPrimary,
                    }}
                  />
                ))}
              </View>
              <Text style={[styles.goalLabel, { color: colors.textMuted }]}>
                {t("streak.goal")}
              </Text>
              <View style={styles.goalChips}>
                {[1, 3, 5].map((goal) => (
                  <SelectableChip
                    key={goal}
                    label={`${goal}`}
                    selected={dailyGoal === goal}
                    onPressIn={haptics.light}
                    onPress={() => {
                      haptics.selection();
                      setDailyGoal(goal as 1 | 3 | 5);
                    }}
                    accessibilityRole="radio"
                    accessibilityLabel={`${t("streak.goal")}: ${goal}`}
                    containerStyle={styles.timeChip}
                    labelStyle={styles.timeChipText}
                    palette={{
                      idleBackground: colors.background,
                      activeBackground: colors.brandText,
                      idleBorder: colors.outline + "55",
                      activeBorder: colors.brandText,
                      idleText: colors.textMuted,
                      activeText: colors.onPrimary,
                    }}
                  />
                ))}
              </View>
            </>
          )}
        </View>
      </View>
    );
  };

  const renderPagination = () => (
    <View style={styles.paginationContainer}>
      {slides.map((_, index) => (
        <PaginationDot
          key={index}
          index={index}
          scrollX={scrollX}
          color={colors.brandText}
          width={screenWidth}
        />
      ))}
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <GlassGradientBackdrop />
      <Animated.View
        entering={FadeIn.duration(220)}
        style={[styles.skipContainer, { top: Math.max(insets.top, 12) + 8 }]}
      >
        <PressableScale
          onPress={skipOnboarding}
          style={styles.skipButton}
          accessibilityRole="button"
        >
          <Text style={[styles.skipText, { color: colors.textMuted }]}>
            {t("onboarding.skip")}
          </Text>
        </PressableScale>
      </Animated.View>

      <FlatList
        ref={flatListRef}
        data={slides}
        renderItem={renderSlide}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        getItemLayout={(_, index) => ({
          length: screenWidth,
          offset: screenWidth * index,
          index,
        })}
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        bounces={false}
        onLayout={(e) => setListHeight(e.nativeEvent.layout.height)}
      />

      <Animated.View entering={FadeIn.duration(220)} style={styles.bottomSection}>
        {renderPagination()}

        {isReminderSlide ? (
          <View style={styles.reminderActions}>
            <PressableScale
              onPress={enableReminderAndFinish}
              disabled={enablingReminder}
              style={[
                styles.actionButton,
                {
                  backgroundColor: colors.brandText,
                  opacity: enablingReminder ? 0.6 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ disabled: enablingReminder }}
            >
              <Text style={[styles.actionButtonText, { color: colors.onPrimary }]}>
                {enablingReminder
                  ? t("onboarding.enabling")
                  : t("onboarding.enableReminders")}
              </Text>
              <Ionicons
                name="checkmark"
                size={18}
                color={colors.onPrimary}
                style={{ marginLeft: 8 }}
                accessible={false}
              />
            </PressableScale>
            <PressableScale
              onPress={skipReminderAndFinish}
              style={styles.secondaryAction}
              accessibilityRole="button"
            >
              <Text style={[styles.secondaryActionText, { color: colors.textMuted }]}>
                {t("onboarding.notNow")}
              </Text>
            </PressableScale>
          </View>
        ) : (
          <PressableScale
            onPress={goToNextSlide}
            style={[styles.actionButton, { backgroundColor: colors.brandText }]}
            accessibilityRole="button"
          >
            <Text style={[styles.actionButtonText, { color: colors.onPrimary }]}>
              {t("onboarding.next")}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={18}
              color={colors.onPrimary}
              style={{ marginLeft: 8 }}
              accessible={false}
            />
          </PressableScale>
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  skipContainer: {
    position: "absolute",
    right: 20,
    zIndex: 10,
  },
  skipButton: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  skipText: {
    fontSize: 15,
    fontWeight: "600",
  },
  slide: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 36,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 30,
  },
  textContainer: {
    width: "100%",
    alignItems: "center",
  },
  title: {
    ...Type.title,
    fontSize: 28,
    lineHeight: 34,
    marginBottom: 4,
    textAlign: "center",
  },
  subtitle: {
    ...Type.label,
    fontSize: 15,
    marginBottom: 14,
    textAlign: "center",
  },
  description: {
    ...Type.body,
    fontSize: 15,
    lineHeight: 24,
    textAlign: "center",
    maxWidth: 300,
  },
  languageHeader: {
    alignItems: "center",
    marginBottom: 22,
  },
  languageOrnament: {
    width: 240,
    height: 44,
    marginBottom: 10,
  },
  languageTitle: {
    fontWeight: "700",
    fontSize: 27,
    marginBottom: 6,
    textAlign: "center",
  },
  languageBody: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 300,
  },
  languageGrid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 4,
  },
  languageChipWrap: {
    width: "48.5%",
  },
  languageChip: {
    width: "100%",
    minHeight: 46,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  timeChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
    marginTop: 28,
  },
  goalLabel: {
    ...Type.caption,
    fontSize: 12,
    textAlign: "center",
    marginTop: 18,
  },
  goalChips: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginTop: 8,
  },
  timeChip: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  timeChipText: {
    ...Type.label,
    fontSize: 14,
  },
  bottomSection: {
    paddingHorizontal: 32,
    paddingBottom: 32,
  },
  paginationContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
  },
  paginationDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 3,
  },
  reminderActions: {
    gap: 12,
  },
  actionButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    minHeight: 48,
    borderRadius: Radius.sm,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryAction: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingVertical: 8,
  },
  secondaryActionText: {
    fontSize: 15,
    fontWeight: "500",
  },
});

import { memo, useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import {
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView as RNScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  GestureDetector,
  ScrollView,
  usePanGesture,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import Constants from "expo-constants";
import { useAudioPlayer } from "expo-audio";
import { Text } from "@/components/ui/AppText";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/ui/PressableScale";
import { IOSToggle } from "@/components/ui/IOSToggle";
import { GlassGradientBackdrop } from "@/components/ui/GlassGradientBackdrop";
import { useTheme } from "@/context/theme-context";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useVerseNavMode } from "@/hooks/useVerseNavMode";
import { useTranslation } from "@/hooks/useTranslation";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { GlassTokens, Scrim } from "@/theme/design-tokens";
import { haptics } from "@/lib/haptics";
import { INTL_LOCALES } from "@/lib/i18n";
import { CONTENT_LANGUAGES } from "@/constants/languages";
import { ROUTES } from "@/constants/routes";
import { APP_URLS } from "@/constants/app-urls";
import {
  cancelDailyVerseNotifications,
  cancelStreakAtRiskNotification,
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

const WHEEL_ITEM_HEIGHT = 40;
const WHEEL_VISIBLE_ITEMS = 5;
const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const MINUTES = Array.from({ length: 60 }, (_, index) =>
  String(index).padStart(2, "0")
);
const PERIODS = ["AM", "PM"];
const TIME_PRESETS = ["09:00", "12:00", "16:00", "18:00"];
const WHEEL_TICK_SOUND = require("../assets/sounds/wheel-tick.wav");

function to24Hour(hour12: number, minute: number, period: string): string {
  let hours = hour12 % 12;
  if (period === "PM") hours += 12;
  return `${pad(hours)}:${pad(minute)}`;
}

function splitTime(time: string) {
  const [rawHour, rawMinute] = time.split(":").map(Number);
  const hours = Number.isFinite(rawHour) ? rawHour : 8;
  const minutes = Number.isFinite(rawMinute) ? rawMinute : 0;
  return {
    hour12: hours % 12 || 12,
    minute: minutes,
    period: hours >= 12 ? "PM" : "AM",
  };
}

const WheelItem = memo(function WheelItem({
  item,
  selected,
  selectedColor,
  mutedColor,
}: {
  item: string;
  selected: boolean;
  selectedColor: string;
  mutedColor: string;
}) {
  return (
    <View style={styles.wheelItem}>
      <Text
        style={[
          styles.wheelText,
          {
            color: selected ? selectedColor : mutedColor,
            opacity: selected ? 1 : 0.5,
            fontWeight: selected ? "700" : "500",
            fontSize: selected ? 22 : 19,
          },
        ]}
      >
        {item}
      </Text>
    </View>
  );
});

function WheelColumn({
  items,
  value,
  onChange,
  width,
  loop = false,
}: {
  items: string[];
  value: string;
  onChange: (value: string) => void;
  width: number;
  loop?: boolean;
}) {
  const { colors } = useAppTheme();
  const scrollRef = useRef<ComponentRef<typeof RNScrollView>>(null);
  const tickPlayer = useAudioPlayer(WHEEL_TICK_SOUND);
  const selectedIndex = Math.max(0, items.indexOf(value));
  const displayItems = loop
    ? Array.from({ length: items.length * 3 }, (_, index) => items[index % items.length])
    : items;
  const targetIndex = loop ? items.length + selectedIndex : selectedIndex;
  const [activeIndex, setActiveIndex] = useState(targetIndex);
  const activeIndexRef = useRef(targetIndex);
  const internalValueRef = useRef<string | null>(null);
  const draggingRef = useRef(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastOffsetRef = useRef(targetIndex * WHEEL_ITEM_HEIGHT);

  useEffect(() => {
    tickPlayer.volume = 0.8;
  }, [tickPlayer]);

  const clearSettleTimer = () => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  };

  useEffect(() => {
    const internal = internalValueRef.current === value;
    internalValueRef.current = null;
    if (internal) return;
    activeIndexRef.current = targetIndex;
    setActiveIndex(targetIndex);
    lastOffsetRef.current = targetIndex * WHEEL_ITEM_HEIGHT;
    const id = setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: targetIndex * WHEEL_ITEM_HEIGHT,
        animated: false,
      });
    }, 0);
    return () => clearTimeout(id);
  }, [targetIndex, value]);

  useEffect(() => clearSettleTimer, []);

  const indexFromOffset = (offsetY: number) =>
    Math.min(
      displayItems.length - 1,
      Math.max(0, Math.round(offsetY / WHEEL_ITEM_HEIGHT))
    );

  const playTick = () => {
    try {
      const restart = tickPlayer.seekTo(0);
      if (restart && typeof restart.then === "function") {
        restart
          .then(() => tickPlayer.play())
          .catch(() => {
            try {
              tickPlayer.play();
            } catch {}
          });
      } else {
        tickPlayer.play();
      }
    } catch {
      try {
        tickPlayer.play();
      } catch {}
    }
  };

  const handleScroll = (offsetY: number) => {
    lastOffsetRef.current = offsetY;
    const index = indexFromOffset(offsetY);
    if (index === activeIndexRef.current) return;
    activeIndexRef.current = index;
    setActiveIndex(index);
    playTick();
  };

  const commitOffset = () => {
    clearSettleTimer();
    const offsetY = lastOffsetRef.current;
    const index = indexFromOffset(offsetY);
    const itemIndex = loop ? index % items.length : index;
    const next = items[itemIndex];
    if (next !== undefined && next !== value) {
      internalValueRef.current = next;
      onChange(next);
    }
    if (loop) {
      const resolved = next ?? value;
      const middle = items.length + Math.max(0, items.indexOf(resolved));
      if (index !== middle) {
        activeIndexRef.current = middle;
        setActiveIndex(middle);
        lastOffsetRef.current = middle * WHEEL_ITEM_HEIGHT;
        scrollRef.current?.scrollTo({
          y: middle * WHEEL_ITEM_HEIGHT,
          animated: false,
        });
      }
    }
  };

  const scheduleCommit = (delay = 130) => {
    clearSettleTimer();
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      if (!draggingRef.current) commitOffset();
    }, delay);
  };

  return (
    <View style={[styles.wheelColumn, { width }]}>
      <RNScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        bounces={false}
        snapToInterval={WHEEL_ITEM_HEIGHT}
        decelerationRate="normal"
        contentContainerStyle={{
          paddingVertical: WHEEL_ITEM_HEIGHT * Math.floor(WHEEL_VISIBLE_ITEMS / 2),
        }}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          draggingRef.current = true;
          clearSettleTimer();
        }}
        onScroll={(event) => {
          const offsetY = event.nativeEvent.contentOffset.y;
          handleScroll(offsetY);
          if (!draggingRef.current) scheduleCommit();
        }}
        onScrollEndDrag={() => {
          draggingRef.current = false;
          scheduleCommit(120);
        }}
        onMomentumScrollBegin={() => {
          clearSettleTimer();
        }}
        onMomentumScrollEnd={() => {
          draggingRef.current = false;
          commitOffset();
        }}
      >
        {displayItems.map((item, index) => (
          <WheelItem
            key={`${item}-${index}`}
            item={item}
            selected={index === activeIndex}
            selectedColor={colors.text}
            mutedColor={colors.textMuted}
          />
        ))}
      </RNScrollView>
    </View>
  );
}

type PickerKey = "theme" | "uiLanguage" | "contentLanguage" | "nav";
type Option = { value: string; label: string };

function SettingsSheet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, setTheme } = useTheme();
  const { colors, isGlass, isDark } = useAppTheme();
  const { language, uiLanguage, setLanguage, setUiLanguage } = useContentLanguage();
  const { resetAllProgress } = useReadingProgress();
  const { mode: navMode, setMode: setNavMode } = useVerseNavMode();
  const { t } = useTranslation();
  const [time, setTime] = useState("08:00");
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [notificationsBusy, setNotificationsBusy] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [draftTime, setDraftTime] = useState("08:00");
  const [picker, setPicker] = useState<PickerKey | null>(null);
  const reducedMotion = useReducedMotion();
  const translateY = useSharedValue(900);
  const backdropOpacity = useSharedValue(0);
  const sheetHeight = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const dragging = useSharedValue(0);
  const dragStartY = useSharedValue(0);
  const dragDistance = useSharedValue(0);
  const dragVelocity = useSharedValue(0);
  const closingRef = useRef(false);
  const enteredRef = useRef(false);

  useEffect(() => {
    getStoredPreferences()
      .then((prefs) => {
        setTime(prefs.time);
        setNotificationsEnabled(prefs.enabled);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    if (reducedMotion) {
      translateY.set(0);
      backdropOpacity.set(1);
      return;
    }
    translateY.set(900);
    backdropOpacity.set(0);
    translateY.set(withTiming(0, { duration: 280 }));
    backdropOpacity.set(withTiming(1, { duration: 220 }));
  }, [reducedMotion, translateY, backdropOpacity]);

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
    const duration = 220;
    const target = Math.max(sheetHeight.get(), 620) + 48;
    backdropOpacity.set(withTiming(0, { duration }));
    translateY.set(
      withTiming(target, { duration }, (finished) => {
        if (finished) scheduleOnRN(finishClose);
      })
    );
  }, [finishClose, reducedMotion, backdropOpacity, translateY, sheetHeight]);

  const settleSheet = () => {
    "worklet";
    if (!dragging.get()) return;
    dragging.set(0);
    const y = dragDistance.get();
    const vy = dragVelocity.get();
    if (y > 110 || vy > 900) {
      scheduleOnRN(close);
    } else {
      translateY.set(
        reducedMotion
          ? 0
          : withSpring(0, { damping: 20, stiffness: 230, mass: 1 })
      );
    }
  };

  const dismissPan = usePanGesture({
    activeOffsetY: [-10000, 8],
    failOffsetX: [-48, 48],
    shouldCancelWhenOutside: false,
    onUpdate: (event) => {
      "worklet";
      if (!dragging.get()) {
        if (scrollY.get() <= 0.5 && event.translationY > 0) {
          dragging.set(1);
          dragStartY.set(event.translationY);
          dragVelocity.set(event.velocityY);
          dragDistance.set(0);
          translateY.set(0);
        }
        return;
      }
      const y = Math.max(0, event.translationY - dragStartY.get());
      dragDistance.set(y);
      dragVelocity.set(event.velocityY);
      translateY.set(y);
    },
    onDeactivate: () => {
      "worklet";
      settleSheet();
    },
    onFinalize: () => {
      "worklet";
      settleSheet();
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.get(),
  }));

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
    await setStoredPreferences(notificationsEnabled, nextTime);
    if (notificationsEnabled) {
      await scheduleNextDailyVerseNotification().catch(() => {});
    }
  };

  const toggleNotifications = async (next: boolean) => {
    if (notificationsBusy) return;
    setNotificationsBusy(true);
    try {
      if (next) {
        const granted = await requestNotificationPermissions();
        if (!granted) {
          setNotificationsEnabled(false);
          await setStoredPreferences(false, time);
          Alert.alert(
            t("settings.couldNotEnableTitle"),
            t("settings.couldNotEnableBody")
          );
          return;
        }
        setNotificationsEnabled(true);
        await setStoredPreferences(true, time);
        await scheduleNextDailyVerseNotification().catch(() => {});
      } else {
        setNotificationsEnabled(false);
        await setStoredPreferences(false, time);
        await cancelDailyVerseNotifications().catch(() => {});
        await cancelStreakAtRiskNotification().catch(() => {});
      }
    } finally {
      setNotificationsBusy(false);
    }
  };

  const themes = [
    { key: "light" as const, label: t("theme.light") },
    { key: "dark" as const, label: t("theme.dark") },
    { key: "system" as const, label: t("theme.system") },
  ];
  const themeLabel = themes.find((item) => item.key === theme)?.label ?? t("theme.system");
  const appLanguageLabel =
    CONTENT_LANGUAGES.find((item) => item.code === uiLanguage)?.nativeLabel ?? "English";
  const contentLanguageLabel =
    CONTENT_LANGUAGES.find((item) => item.code === language)?.nativeLabel ?? "English";
  const navLabel =
    navMode === "horizontal" ? t("settings.leftRight") : t("settings.vertical");

  const cardStyle = {
    backgroundColor: isGlass ? GlassTokens.surfaceStrong : colors.surfaceElevated,
    borderColor: isDark ? colors.outline + "26" : colors.outline + "22",
  };
  const separatorColor = isDark ? colors.outline + "1F" : colors.outline + "1F";
  const iconColor = colors.brandText;
  const inactiveToggle = isDark
    ? "rgba(255, 255, 255, 0.18)"
    : "rgba(122, 87, 16, 0.22)";

  const openLink = (url: string) => {
    haptics.light();
    Linking.openURL(url).catch(() => {});
  };

  const handleResetProgress = () => {
    haptics.heavy();
    Alert.alert(t("settings.resetTitle"), t("settings.resetBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("settings.resetConfirm"),
        style: "destructive",
        onPress: async () => {
          await resetAllProgress();
          haptics.success();
          Alert.alert(t("settings.resetDoneTitle"), t("settings.resetDoneBody"));
        },
      },
    ]);
  };

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  const pickerConfig = (() => {
    switch (picker) {
      case "theme":
        return {
          title: t("settings.theme"),
          options: themes.map((item) => ({ value: item.key, label: item.label })),
          selected: theme,
          onSelect: (value: string) => setTheme(value as "light" | "dark" | "system"),
        };
      case "uiLanguage":
        return {
          title: t("settings.appLanguage"),
          options: CONTENT_LANGUAGES.map((item) => ({
            value: item.code,
            label: item.nativeLabel,
          })),
          selected: uiLanguage,
          onSelect: (value: string) =>
            setUiLanguage(value as typeof uiLanguage),
        };
      case "contentLanguage":
        return {
          title: t("settings.scriptureLanguage"),
          options: CONTENT_LANGUAGES.map((item) => ({
            value: item.code,
            label: item.nativeLabel,
          })),
          selected: language,
          onSelect: (value: string) => setLanguage(value as typeof language),
        };
      case "nav":
        return {
          title: t("settings.verseNavigation"),
          options: [
            { value: "horizontal", label: t("settings.leftRight") },
            { value: "vertical", label: t("settings.vertical") },
          ],
          selected: navMode,
          onSelect: (value: string) => setNavMode(value as "horizontal" | "vertical"),
        };
      default:
        return null;
    }
  })();

  const renderRow = ({
    icon,
    label,
    value,
    onPress,
    trailing,
    last,
    tone = "default",
  }: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    value?: string;
    onPress?: () => void;
    trailing?: React.ReactNode;
    last?: boolean;
    tone?: "default" | "danger";
  }) => {
    const toneColor = tone === "danger" ? colors.danger : iconColor;
    const content = (
      <>
        <Ionicons name={icon} size={20} color={toneColor} accessible={false} />
        <Text
          style={[
            styles.rowLabel,
            { color: tone === "danger" ? colors.danger : colors.text },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
        {value ? (
          <Text style={[styles.rowValue, { color: colors.textMuted }]} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
        {trailing ??
          (onPress ? (
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textMuted}
              accessible={false}
            />
          ) : null)}
      </>
    );
    const rowStyle = [styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: separatorColor }];
    if (onPress) {
      return (
        <PressableScale
          onPress={onPress}
          style={rowStyle}
          accessibilityRole="button"
          accessibilityLabel={value ? `${label}, ${value}` : label}
        >
          {content}
        </PressableScale>
      );
    }
    return <View style={rowStyle}>{content}</View>;
  };

  return (
    <View
      style={styles.screen}
      accessibilityViewIsModal
      role="dialog"
      aria-modal
      aria-label={t("settings.title")}
    >
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.backdropTint, backdropStyle]}
      />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={close}
        accessibilityLabel={t("common.close")}
      />
      <GestureDetector gesture={dismissPan}>
        <Animated.View
          onLayout={(event) =>
            sheetHeight.set(event.nativeEvent.layout.height)
          }
          style={[
            styles.container,
            { backgroundColor: colors.background },
            sheetStyle,
          ]}
        >
          <GlassGradientBackdrop />
      <View style={styles.header}>
        <PressableScale
          onPress={close}
          style={[
            styles.backButton,
            {
              backgroundColor: isGlass ? GlassTokens.surfaceSoft : colors.surface,
              borderColor: isGlass ? GlassTokens.border : colors.outline + "33",
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} accessible={false} />
        </PressableScale>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
          numberOfLines={1}
        >
          {t("settings.title")}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
        scrollEventThrottle={16}
        onScroll={(event) => scrollY.set(event.nativeEvent.contentOffset.y)}
        simultaneousWith={dismissPan}
        style={styles.scrollBox}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 16) + 20 },
        ]}
      >
        <View style={[styles.group, cardStyle]}>
          {renderRow({
            icon: "notifications-outline",
            label: t("settings.notifications"),
            trailing: (
              <IOSToggle
                value={notificationsEnabled}
                onValueChange={(next) => void toggleNotifications(next)}
                disabled={notificationsBusy}
                activeColor={colors.brandText}
                inactiveColor={inactiveToggle}
                accessibilityLabel={t("settings.notifications")}
              />
            ),
          })}
          {renderRow({
            icon: "time-outline",
            label: t("settings.notificationTime"),
            value: formattedTime,
            onPress: () => {
              haptics.selection();
              setDraftTime(time);
              setShowTimePicker(true);
            },
            last: true,
          })}
        </View>

        <View style={[styles.group, cardStyle]}>
          {renderRow({
            icon: "contrast-outline",
            label: t("settings.theme"),
            value: themeLabel,
            onPress: () => {
              haptics.selection();
              setPicker("theme");
            },
            last: true,
          })}
        </View>

        <View style={[styles.group, cardStyle]}>
          {renderRow({
            icon: "language-outline",
            label: t("settings.appLanguage"),
            value: appLanguageLabel,
            onPress: () => {
              haptics.selection();
              setPicker("uiLanguage");
            },
          })}
          {renderRow({
            icon: "book-outline",
            label: t("settings.scriptureLanguage"),
            value: contentLanguageLabel,
            onPress: () => {
              haptics.selection();
              setPicker("contentLanguage");
            },
          })}
          {renderRow({
            icon: "swap-horizontal-outline",
            label: t("settings.verseNavigation"),
            value: navLabel,
            onPress: () => {
              haptics.selection();
              setPicker("nav");
            },
            last: true,
          })}
        </View>

        <View style={[styles.group, cardStyle]}>
          {renderRow({
            icon: "information-circle-outline",
            label: t("settings.version"),
            value: appVersion,
          })}
          {renderRow({
            icon: "help-circle-outline",
            label: t("settings.support"),
            onPress: () => openLink(APP_URLS.support),
          })}
          {renderRow({
            icon: "shield-checkmark-outline",
            label: t("settings.privacy"),
            onPress: () => openLink(APP_URLS.privacyPolicy),
          })}
          {renderRow({
            icon: "document-text-outline",
            label: t("settings.terms"),
            onPress: () => openLink(APP_URLS.termsOfService),
            last: true,
          })}
        </View>

        <PressableScale
          onPress={handleResetProgress}
          style={[
            styles.resetButton,
            {
              backgroundColor: isGlass ? GlassTokens.surfaceStrong : colors.raised,
              borderColor: colors.danger + "33",
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t("settings.resetProgress")}
        >
          <Ionicons name="refresh-outline" size={18} color={colors.danger} accessible={false} />
          <Text style={[styles.resetText, { color: colors.danger }]}>
            {t("settings.resetProgress")}
          </Text>
        </PressableScale>
      </ScrollView>

      {pickerConfig ? (
        <Modal
          transparent
          animationType="fade"
          visible={!!picker}
          onRequestClose={() => setPicker(null)}
        >
          <View style={styles.optionBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setPicker(null)}
              accessibilityLabel={t("common.close")}
            />
            <View
              style={[
                styles.optionCard,
                {
                  backgroundColor: isGlass ? colors.background : colors.raised,
                  borderColor: colors.outline + "26",
                },
              ]}
            >
              <Text style={[styles.optionTitle, { color: colors.text }]}>
                {pickerConfig.title}
              </Text>
              {pickerConfig.options.map((option: Option, index: number) => {
                const selected = pickerConfig.selected === option.value;
                return (
                  <PressableScale
                    key={option.value}
                    onPress={() => {
                      haptics.selection();
                      pickerConfig.onSelect(option.value);
                      setPicker(null);
                    }}
                    style={[
                      styles.optionRow,
                      index < pickerConfig.options.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: colors.outline + "1F",
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.optionLabel,
                        {
                          color: selected ? colors.brandText : colors.text,
                          fontWeight: selected ? "700" : "500",
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                    {selected ? (
                      <Ionicons
                        name="checkmark"
                        size={20}
                        color={colors.brandText}
                        accessible={false}
                      />
                    ) : null}
                  </PressableScale>
                );
              })}
            </View>
          </View>
        </Modal>
      ) : null}

      {showTimePicker ? (
        <Modal
          transparent
          animationType="fade"
          onRequestClose={() => setShowTimePicker(false)}
        >
          <View style={styles.timeBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setShowTimePicker(false)}
              accessibilityLabel={t("common.close")}
            />
            <View
              style={[
                styles.timeCard,
                {
                  backgroundColor: isGlass ? colors.background : colors.raised,
                  borderColor: colors.outline + "26",
                },
              ]}
            >
              <Text style={[styles.timeTitle, { color: colors.text }]}>
                {t("settings.time")}
              </Text>

              {(() => {
                const { hour12, minute, period } = splitTime(draftTime);
                return (
                  <>
                    <View style={styles.wheelArea}>
                      <View
                        pointerEvents="none"
                        style={[
                          styles.wheelHighlight,
                          {
                            backgroundColor: isDark
                              ? "rgba(255,255,255,0.08)"
                              : colors.surface,
                            borderColor: colors.outline + "26",
                          },
                        ]}
                      />
                      <WheelColumn
                        items={HOURS}
                        value={String(hour12)}
                        width={64}
                        loop
                        onChange={(nextHour) =>
                          setDraftTime(
                            to24Hour(Number(nextHour), minute, period)
                          )
                        }
                      />
                      <Text style={[styles.wheelColon, { color: colors.text }]}>
                        :
                      </Text>
                      <WheelColumn
                        items={MINUTES}
                        value={String(minute).padStart(2, "0")}
                        width={64}
                        loop
                        onChange={(nextMinute) =>
                          setDraftTime(
                            to24Hour(hour12, Number(nextMinute), period)
                          )
                        }
                      />
                      <WheelColumn
                        items={PERIODS}
                        value={period}
                        width={62}
                        onChange={(nextPeriod) =>
                          setDraftTime(
                            to24Hour(hour12, minute, nextPeriod)
                          )
                        }
                      />
                    </View>

                    <Text
                      style={[styles.presetsLabel, { color: colors.textMuted }]}
                    >
                      {t("settings.presets")}
                    </Text>
                    <View style={styles.presetRow}>
                      {TIME_PRESETS.map((preset) => {
                        const presetParts = splitTime(preset);
                        const selected = draftTime === preset;
                        return (
                          <PressableScale
                            key={preset}
                            onPress={() => {
                              haptics.selection();
                              setDraftTime(preset);
                            }}
                            style={[
                              styles.presetChip,
                              {
                                borderColor: selected
                                  ? colors.brandText
                                  : colors.outline + "33",
                                backgroundColor: selected
                                  ? colors.brandText + "14"
                                  : colors.surface,
                              },
                            ]}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                          >
                            <Text
                              style={[
                                styles.presetText,
                                {
                                  color: selected
                                    ? colors.brandText
                                    : colors.textMuted,
                                  fontWeight: selected ? "700" : "600",
                                },
                              ]}
                            >
                              {presetParts.hour12} {presetParts.period}
                            </Text>
                          </PressableScale>
                        );
                      })}
                    </View>
                  </>
                );
              })()}

              <PressableScale
                onPress={() => {
                  haptics.light();
                  void changeTime(dateForTime(draftTime));
                  setShowTimePicker(false);
                }}
                style={[styles.timeDone, { backgroundColor: colors.brandText }]}
                accessibilityRole="button"
              >
                <Text style={[styles.timeDoneText, { color: colors.onPrimary }]}>
                  {t("common.done")}
                </Text>
              </PressableScale>
            </View>
          </View>
        </Modal>
      ) : null}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdropTint: {
    backgroundColor: Scrim.default,
  },
  container: {
    height: "92%",
    width: "100%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 12,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  headerSpacer: {
    width: 42,
    height: 42,
  },
  title: {
    flex: 1,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
    textAlign: "center",
  },
  scrollBox: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 14,
  },
  group: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  row: {
    minHeight: 58,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
  },
  rowValue: {
    fontSize: 14,
    fontWeight: "500",
    maxWidth: "42%",
  },
  resetButton: {
    minHeight: 54,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  resetText: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  optionBackdrop: {
    flex: 1,
    backgroundColor: Scrim.default,
    justifyContent: "center",
    padding: 24,
  },
  optionCard: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
    paddingBottom: 8,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    paddingVertical: 10,
    marginBottom: 2,
  },
  optionRow: {
    minHeight: 50,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  optionLabel: {
    fontSize: 15,
    flex: 1,
  },
  timeBackdrop: {
    flex: 1,
    backgroundColor: Scrim.default,
    justifyContent: "center",
    padding: 18,
  },
  timeCard: {
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    alignItems: "stretch",
  },
  timeTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 4,
  },
  wheelArea: {
    height: WHEEL_ITEM_HEIGHT * WHEEL_VISIBLE_ITEMS,
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  wheelHighlight: {
    position: "absolute",
    left: 46,
    right: 46,
    top: WHEEL_ITEM_HEIGHT * Math.floor(WHEEL_VISIBLE_ITEMS / 2),
    height: WHEEL_ITEM_HEIGHT,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  wheelColumn: {
    height: WHEEL_ITEM_HEIGHT * WHEEL_VISIBLE_ITEMS,
  },
  wheelItem: {
    height: WHEEL_ITEM_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  wheelText: {
    textAlign: "center",
  },
  wheelColon: {
    fontSize: 22,
    fontWeight: "700",
    width: 14,
    textAlign: "center",
    marginTop: -2,
  },
  presetsLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 6,
    marginBottom: 8,
  },
  presetRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  presetChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  presetText: {
    fontSize: 12.5,
    textAlign: "center",
  },
  timeDone: {
    minHeight: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  timeDoneText: {
    fontSize: 15,
    fontWeight: "700",
  },
});

export default SettingsSheet;

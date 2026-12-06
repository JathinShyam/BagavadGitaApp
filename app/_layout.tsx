import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  router,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import {
  useEffect,
  useState,
  useRef,
  useCallback,
  type ComponentProps,
  type ReactNode,
} from "react";
import { AppState, AppStateStatus, Platform, StatusBar } from "react-native";
import "react-native-reanimated";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import {
  useFonts as usePlayfair,
  PlayfairDisplay_400Regular,
  PlayfairDisplay_400Regular_Italic,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
} from "@expo-google-fonts/playfair-display";
import {
  useFonts as useLiterata,
  Literata_400Regular,
  Literata_400Regular_Italic,
  Literata_500Medium,
  Literata_600SemiBold,
} from "@expo-google-fonts/literata";
import { ThemeProvider as AppThemeProvider, useTheme as useAppThemeMode } from "@/context/theme-context";
import { LanguageProvider } from "@/context/language-context";
import { ToastProvider } from "@/components/ui/Toast";
import { LaunchIntro } from "@/components/ui/LaunchIntro";
import { ReadingProgressProvider } from "@/hooks/useReadingProgress";
import { AudioQueueProvider } from "@/context/audio-queue-context";
import { BottomDock } from "@/components/navigation/BottomDock";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { HomeBackButton } from "@/components/ui/HomeBackButton";
import { getVerseForDate } from "@/lib/daily-verse";
import { scheduleNextDailyVerseNotification } from "@/lib/daily-verse-notifications";
import { shouldLoadExpoNotifications } from "@/lib/notification-availability";
import { syncDailyVerseWidget } from "@/lib/widget-data";
import { setHapticsEnabled } from "@/lib/haptics";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { ROUTES } from "@/constants/routes";
import { STORAGE_KEYS } from "@/constants/storage-keys";

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync().catch(() => {});

/** Keeps React Navigation chrome in sync with the app's own theme setting. */
function NavigationThemeProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useAppThemeMode();
  // Expo Router 58 owns its React Navigation fork; its theme type is stricter
  // than the bundled `DefaultTheme`/`DarkTheme` constants.
  const theme = (resolvedTheme === "dark" ? DarkTheme : DefaultTheme) as unknown as ComponentProps<
    typeof ThemeProvider
  >["value"];
  return (
    <ThemeProvider value={theme}>
      {/* Android kept the splash's light icons, invisible on the cream theme (BUG-006). */}
      <StatusBar
        barStyle={resolvedTheme === "dark" ? "light-content" : "dark-content"}
      />
      {children}
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [playfairLoaded] = usePlayfair({
    PlayfairDisplay_400Regular,
    PlayfairDisplay_400Regular_Italic,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
  });
  // Literata is the screen-reading serif for English scripture and prose.
  // Bundled locally (no runtime CDN) so the app stays fully offline.
  const [literataLoaded] = useLiterata({
    Literata_400Regular,
    Literata_400Regular_Italic,
    Literata_500Medium,
    Literata_600SemiBold,
  });
  const [isOnboardingComplete, setIsOnboardingComplete] = useState<boolean | null>(null);
  // Reduce Motion also silences haptics — the system setting means "no
  // unsolicited feedback", not only "no movement" (BUG-027 §D).
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    setHapticsEnabled(!reducedMotion);
  }, [reducedMotion]);
  // Web starts without the splash so static HTML and the client agree; the
  // effect below opts in on the first visit to "/" in a browser session.
  // Native plays the intro once per install, not on every cold start.
  const [showLaunchIntro, setShowLaunchIntro] = useState(Platform.OS !== "web");
  const [introChecked, setIntroChecked] = useState(Platform.OS === "web");

  useEffect(() => {
    if (Platform.OS !== "web") return;
    try {
      const SEEN = "gitajyoti.launchIntroSeen";
      const isEntry = ["/", "/onboarding"].includes(window.location.pathname);
      if (isEntry && !window.sessionStorage.getItem(SEEN)) {
        window.sessionStorage.setItem(SEEN, "1");
        setShowLaunchIntro(true);
      }
    } catch {
      // Storage blocked (private mode): skip the splash rather than replay it.
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEYS.LAUNCH_INTRO_SHOWN)
      .then((value) => {
        if (!mounted) return;
        if (value === "true") {
          setShowLaunchIntro(false);
        } else {
          // Mark as seen immediately: a kill during the intro must not replay it.
          AsyncStorage.setItem(STORAGE_KEYS.LAUNCH_INTRO_SHOWN, "true").catch(() => {});
        }
        setIntroChecked(true);
      })
      .catch(() => {
        if (mounted) setIntroChecked(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const loaded = playfairLoaded && literataLoaded;
  const pendingNavigationPathRef = useRef<string | null>(null);

  const isNavigationReady = loaded && isOnboardingComplete !== null && introChecked;

  const flushPendingNavigation = useCallback(() => {
    if (!isNavigationReady) return;
    if (isOnboardingComplete !== true) return;
    // Wait for intro so deep links don't fight the entrance.
    if (showLaunchIntro) return;
    const path = pendingNavigationPathRef.current;
    if (!path) return;
    pendingNavigationPathRef.current = null;
    router.push(path as any);
  }, [isNavigationReady, isOnboardingComplete, showLaunchIntro]);

  // Latest flush fn for long-lived listeners (notification handler mounts once).
  const flushPendingNavigationRef = useRef(flushPendingNavigation);
  flushPendingNavigationRef.current = flushPendingNavigation;

  useEffect(() => {
    const checkOnboarding = async () => {
      try {
        const value = await AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING);
        setIsOnboardingComplete(value === "true");
      } catch {
        setIsOnboardingComplete(true);
      }
    };
    checkOnboarding();
  }, []);

  useEffect(() => {
    if (loaded && isOnboardingComplete !== null && introChecked) {
      // Reveal the animated intro underneath; native splash disappears cleanly.
      SplashScreen.hideAsync().catch(() => {});
      if (!isOnboardingComplete) {
        router.replace(ROUTES.onboarding);
      }
    }
  }, [loaded, isOnboardingComplete, introChecked]);

  useEffect(() => {
    flushPendingNavigation();
  }, [flushPendingNavigation]);

  const handleLaunchIntroFinish = useCallback(() => {
    setShowLaunchIntro(false);
  }, []);

  // Daily verse notification + widget: on cold start and when returning from background
  const appState = useRef<AppStateStatus>(
    (AppState.currentState as AppStateStatus | null) ?? "active"
  );
  useEffect(() => {
    if (loaded && isOnboardingComplete !== null) {
      scheduleNextDailyVerseNotification().catch(() => {});
      syncDailyVerseWidget().catch(() => {});
    }
  }, [loaded, isOnboardingComplete]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (appState.current.match(/inactive|background/) && nextState === "active") {
        scheduleNextDailyVerseNotification().catch(() => {});
        syncDailyVerseWidget().catch(() => {});
      }
      appState.current = nextState;
    });
    return () => sub.remove();
  }, []);

  // Setup expo-notifications (skip require on Expo Go Android — module throws on load in SDK 53+)
  useEffect(() => {
    if (!shouldLoadExpoNotifications()) return;

    let Notifications: typeof import("expo-notifications") | null = null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy load: module throws on import in Expo Go Android (SDK 53+)
      Notifications = require("expo-notifications");
    } catch {
      return;
    }
    if (!Notifications) return;

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });

    const lastProcessedIdRef = { current: "" };
    const notificationsApi = Notifications;

    type NotificationPayload = {
      verseId?: string;
      screen?: string;
    };

    const clearLastResponse = () => {
      try {
        notificationsApi.clearLastNotificationResponse();
      } catch {
        // Older builds may only expose the async alias
        notificationsApi.clearLastNotificationResponseAsync?.().catch(() => {});
      }
    };

    const handleNotificationResponse = async (
      data: NotificationPayload | undefined,
      responseId: string
    ) => {
      const id = responseId.trim();
      // Without a stable id we cannot safely dedupe; skip rather than auto-open every launch.
      if (!id) return;
      if (id === lastProcessedIdRef.current) return;

      try {
        const alreadyHandled = await AsyncStorage.getItem(
          STORAGE_KEYS.LAST_HANDLED_NOTIFICATION
        );
        if (alreadyHandled === id) {
          lastProcessedIdRef.current = id;
          clearLastResponse();
          return;
        }
      } catch {
        // Continue — still attempt one-shot navigation + clear.
      }

      lastProcessedIdRef.current = id;

      const navigateTo = (path: string) => {
        pendingNavigationPathRef.current = path;
        flushPendingNavigationRef.current();
      };

      if (data?.verseId) {
        navigateTo(ROUTES.verse(data.verseId));
      } else if (data?.screen === "daily-verse") {
        const verse = getVerseForDate(new Date());
        if (verse) navigateTo(ROUTES.verse(verse.id));
      } else {
        // Unknown / empty payload — do not hijack launch into today's verse.
        clearLastResponse();
        return;
      }

      try {
        await AsyncStorage.setItem(STORAGE_KEYS.LAST_HANDLED_NOTIFICATION, id);
      } catch {
        // ignore
      }
      clearLastResponse();
    };

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as NotificationPayload | undefined;
      const id = response.notification.request.identifier ?? "";
      void handleNotificationResponse(data, id);
    });

    // Cold start from a notification tap only — clear after handling so the next
    // normal open does not re-open the same verse.
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!response) return;
        const data = response.notification.request.content.data as
          | NotificationPayload
          | undefined;
        const id = response.notification.request.identifier ?? "";
        return handleNotificationResponse(data, id);
      })
      .catch(() => {});

    return () => sub.remove();
  }, []);

  if (!loaded || isOnboardingComplete === null || !introChecked) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <AppThemeProvider>
          <LanguageProvider>
          <ReadingProgressProvider>
            <AudioQueueProvider>
              <NavigationThemeProvider>
                <ToastProvider>
                  <Stack
                  screenOptions={({ navigation }) => ({
                    headerShown: false,
                    animation: "slide_from_right",
                    animationDuration: 250,
                    gestureEnabled: true,
                    gestureDirection: "horizontal",
                    // iOS otherwise labels the back button with the previous
                    // route's name — "(main)" for anything opened from a tab.
                    headerBackButtonDisplayMode: "minimal",
                    // A shared link or cold deep link has nothing to go back to.
                    headerLeft: navigation.canGoBack()
                      ? undefined
                      : () => <HomeBackButton />,
                  })}
                >
                  <Stack.Screen name="(main)" options={{ headerShown: false }} />
                  <Stack.Screen
                    name="settings"
                    options={{
                      headerShown: false,
                      presentation: "transparentModal",
                      animation: "none",
                      contentStyle: { backgroundColor: "transparent" },
                    }}
                  />
                  <Stack.Screen
                    name="onboarding"
                    options={{
                      headerShown: false,
                      animation: "fade",
                    }}
                  />
                  <Stack.Screen name="+not-found" />
                  </Stack>
                  <BottomDock />
                  {showLaunchIntro && (
                    <LaunchIntro onFinish={handleLaunchIntroFinish} />
                  )}
                </ToastProvider>
              </NavigationThemeProvider>
            </AudioQueueProvider>
          </ReadingProgressProvider>
          </LanguageProvider>
        </AppThemeProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

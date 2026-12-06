import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAudioQueue } from "@/context/audio-queue-context";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTranslation } from "@/hooks/useTranslation";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { getVerseForDate } from "@/lib/daily-verse";
import { VERSE_SEQUENCES } from "@/constants/verse-sequences";
import { getVerseById } from "@/data/verses/verse-catalog";
import { ROUTES } from "@/constants/routes";

type Pillar = "home" | "explore" | "saved";

const NAV: {
  key: Pillar;
  route: string;
  label: "tab.home" | "tab.explore" | "tab.saved";
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "home", route: ROUTES.home, label: "tab.home", icon: "home-outline", iconActive: "home" },
  { key: "explore", route: ROUTES.explore, label: "tab.explore", icon: "compass-outline", iconActive: "compass-outline" },
  { key: "saved", route: ROUTES.saved, label: "tab.saved", icon: "bookmark-outline", iconActive: "bookmark" },
];

/** Patra dock: three-pillar navigation, plus Home's continue-reading bar. */
export function BottomDock() {
  const { colors, isGlass } = useAppTheme();
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const { lastReadVerseId } = useReadingProgress();
  const { stop } = useAudioQueue();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  if (pathname.startsWith("/onboarding") || pathname.startsWith("/settings")) return null;

  const active: Pillar =
    pathname.startsWith("/explore")
      ? "explore"
      : pathname.startsWith("/saved")
        ? "saved"
        : "home";
  const isHomeRoute =
    pathname === "/" || pathname === "/(main)" || pathname === "/index";

  const daily = getVerseForDate(new Date(), language);
  const resumeId = lastReadVerseId ?? daily?.id ?? "2-47";
  const resumeVerse = getVerseById(resumeId) ?? getVerseById("2-47");
  const resumeChapter = resumeVerse?.chapter ?? 2;
  const resumeNumber = resumeVerse?.verse_number ?? "47";
  const sequence = VERSE_SEQUENCES[resumeChapter] ?? [];
  const sequenceIndex = sequence.findIndex((entry) => entry === resumeNumber);
  const nextNumber = sequenceIndex >= 0 ? sequence[sequenceIndex + 1] : undefined;
  const nextVerse = nextNumber
    ? getVerseById(`${resumeChapter}-${nextNumber}`)
    : null;
  const openResume = () => router.push(ROUTES.verse(resumeId));

  return (
    <>
      {insets.bottom > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.bottomMask,
            { height: insets.bottom, backgroundColor: colors.background },
          ]}
        />
      ) : null}
    <View
      pointerEvents="box-none"
      style={[styles.stack, { bottom: Math.max(insets.bottom, 10) }]}
    >
      {isHomeRoute ? (
      <GlassSurface
        radius={14}
        intensity={40}
        style={[
          styles.continueBar,
          {
            backgroundColor: isGlass
              ? "#E8EDE7"
              : colors.raised,
            borderColor: isGlass
              ? "rgba(255,255,255,0.9)"
              : colors.outline + "8C",
          },
        ]}
      >
        {isGlass ? (
          <LinearGradient
            pointerEvents="none"
            colors={[
              "rgba(255,248,231,0)",
              "rgba(255,252,243,0.34)",
              "rgba(255,248,231,0)",
            ]}
            locations={[0.1, 0.52, 0.95]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <Pressable
          onPress={openResume}
          style={styles.continueRow}
          accessibilityRole="button"
          accessibilityLabel={t("home.continueReading")}
        >
          <View
            style={[styles.continueIcon, { backgroundColor: colors.brandText }]}
          >
            <Ionicons name="book-outline" size={18} color={colors.onPrimary} />
          </View>

          <View style={styles.continueCopy}>
            <Text
              numberOfLines={1}
              style={[styles.continueLabel, { color: colors.text }]}
            >
              {t("home.continueReading")}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.continueMeta, { color: colors.textMuted }]}
            >
              {t("common.chapterVerseShortN", {
                chapter: resumeChapter,
                verse: resumeNumber,
              })}
              {nextVerse
                ? ` · ${t("home.nextToRead", {
                    ref: `${nextVerse.chapter}.${nextVerse.verse_number}`,
                  })}`
                : ""}
            </Text>
          </View>

          <View
            style={[
              styles.continueButton,
              {
                borderColor: isGlass
                  ? "rgba(255,255,255,0.9)"
                  : colors.outline + "55",
                backgroundColor: isGlass
                  ? "rgba(255,255,255,0.55)"
                  : "transparent",
              },
            ]}
          >
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.brandText}
            />
          </View>
        </Pressable>
      </GlassSurface>
      ) : null}

      <GlassSurface
        radius={999}
        intensity={40}
        style={[
          styles.nav,
          {
            backgroundColor: isGlass
              ? "#E8EDE7"
              : colors.raised,
            borderColor: isGlass
              ? "rgba(255,255,255,0.9)"
              : colors.brandText,
          },
        ]}
      >
        {isGlass ? (
          <LinearGradient
            pointerEvents="none"
            colors={[
              "rgba(255,248,231,0)",
              "rgba(255,252,243,0.30)",
              "rgba(255,248,231,0)",
            ]}
            locations={[0.08, 0.5, 0.96]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {NAV.map((item) => {
          const selected = active === item.key;
          const ink = selected
            ? isGlass
              ? colors.brandText
              : colors.onPrimary
            : colors.textMuted;
          return (
            <Pressable
              key={item.key}
              onPress={() => {
                stop();
                router.navigate(item.route as never);
              }}
              style={[
                styles.navItem,
                selected &&
                  (isGlass
                    ? styles.glassNavItem
                    : { backgroundColor: colors.brandText }),
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              aria-selected={selected}
              accessibilityLabel={t(item.label)}
            >
              <Ionicons
                name={selected ? item.iconActive : item.icon}
                size={20}
                color={ink}
              />
              <Text style={[styles.navLabel, { color: ink }]}>{t(item.label)}</Text>
            </Pressable>
          );
        })}
      </GlassSurface>
    </View>
    </>
  );
}

const styles = StyleSheet.create({
  bottomMask: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 24,
  },
  stack: {
    position: "absolute",
    left: 12,
    right: 12,
    gap: 6,
    zIndex: 25,
  },
  continueBar: {
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  continueRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  continueIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  continueCopy: {
    flex: 1,
    minWidth: 0,
  },
  continueLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  continueMeta: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 2,
  },
  continueButton: {
    width: 36,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  nav: {
    padding: 4,
    flexDirection: "row",
  },
  navItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  glassNavItem: {
    backgroundColor: "rgba(255,255,255,0.82)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.95)",
    shadowColor: "#7A5710",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 3,
  },
  navLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
});

export default BottomDock;

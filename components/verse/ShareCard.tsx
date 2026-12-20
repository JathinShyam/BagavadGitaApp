import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { LinearGradient } from "expo-linear-gradient";

import { useTranslation } from "@/hooks/useTranslation";
import { useAppTheme } from "@/hooks/useAppTheme";
import { getAppTitle } from "@/constants/languages";
import { translate } from "@/lib/i18n";

type Props = {
  title: string;
  subtitle: string;
  sloka?: string;
  meaning?: string;
  /** Public verse URL printed on the card so a screenshot still leads back. */
  link?: string;
};

const VERSE_PARCHMENT = require("../../assets/images/verse-parchment.png");
const CORNER_MANDALA = require("../../assets/images/verse-corner-mandala.png");
const FILIGREE = require("../../assets/images/filigree-swirl.png");
const BRAND_DIYA = require("../../assets/images/topbar-diya-logo.png");

type Density = {
  padX: number;
  padY: number;
  logo: number;
  app: number;
  title: number;
  subtitle: number;
  label: number;
  sloka: number;
  slokaLine: number;
  meaning: number;
  meaningLine: number;
  footer: number;
  linkSize: number;
  divider: number;
};

const DENSITIES: Density[] = [
  {
    padX: 88,
    padY: 108,
    logo: 88,
    app: 36,
    title: 72,
    subtitle: 40,
    label: 28,
    sloka: 42,
    slokaLine: 62,
    meaning: 35,
    meaningLine: 54,
    footer: 29,
    linkSize: 25,
    divider: 300,
  },
  {
    padX: 80,
    padY: 88,
    logo: 72,
    app: 32,
    title: 62,
    subtitle: 34,
    label: 24,
    sloka: 34,
    slokaLine: 50,
    meaning: 30,
    meaningLine: 46,
    footer: 26,
    linkSize: 22,
    divider: 250,
  },
  {
    padX: 72,
    padY: 64,
    logo: 58,
    app: 28,
    title: 54,
    subtitle: 30,
    label: 22,
    sloka: 30,
    slokaLine: 43,
    meaning: 27,
    meaningLine: 40,
    footer: 24,
    linkSize: 20,
    divider: 220,
  },
  {
    padX: 64,
    padY: 50,
    logo: 48,
    app: 25,
    title: 46,
    subtitle: 26,
    label: 20,
    sloka: 26,
    slokaLine: 37,
    meaning: 24,
    meaningLine: 35,
    footer: 22,
    linkSize: 18,
    divider: 190,
  },
  {
    padX: 56,
    padY: 42,
    logo: 42,
    app: 23,
    title: 42,
    subtitle: 24,
    label: 18,
    sloka: 23,
    slokaLine: 33,
    meaning: 21,
    meaningLine: 31,
    footer: 20,
    linkSize: 17,
    divider: 170,
  },
];

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1920;

function wrappedLineCount(
  text: string | undefined,
  fontSize: number,
  contentWidth: number
): number {
  if (!text) return 0;
  // Average glyph advance is roughly 0.52em for Latin and ~0.62em for Indic.
  const charsPerLine = Math.max(
    18,
    Math.floor(contentWidth / (fontSize * 0.56))
  );
  return text.split("\n").reduce((total, line) => {
    const trimmed = line.trim();
    if (!trimmed) return total + 0.55;
    return total + Math.max(1, Math.ceil(trimmed.length / charsPerLine));
  }, 0);
}

function pickDensity(sloka: string | undefined, meaning: string | undefined): Density {
  for (const d of DENSITIES) {
    const contentWidth = CARD_WIDTH - d.padX * 2;
    const headerHeight =
      d.padY + d.logo + 22 + d.title * 1.18 + 6 + d.subtitle * 1.32 + 28;
    const slokaHeight = sloka
      ? 32 + wrappedLineCount(sloka, d.sloka, contentWidth) * d.slokaLine + 40
      : 0;
    const meaningHeight = meaning
      ? 32 + wrappedLineCount(meaning, d.meaning, contentWidth) * d.meaningLine + 40
      : 0;
    const footerHeight = 96;
    const total = headerHeight + slokaHeight + meaningHeight + footerHeight + d.padY;
    if (total <= CARD_HEIGHT - 88) return d;
  }
  return DENSITIES[DENSITIES.length - 1];
}

/**
 * One continuous poster card — header, sloka, meaning and footer share the same
 * parchment surface and are joined by ornamental rules rather than floating in
 * separate boxes. Typography scales down for long verses so the 1080×1920
 * capture never clips.
 */
export function ShareCard({
  title,
  subtitle,
  sloka,
  meaning,
  link,
}: Props) {
  const { contentLanguage } = useTranslation();
  const { colors, isDark, isGlass } = useAppTheme();
  const m = pickDensity(sloka, meaning);

  const gradient = isDark
    ? (["#17130D", "#201A11", "#0B0A09"] as const)
    : isGlass
      ? (["#FCF7ED", "#F5EBD7", "#EFE2C9"] as const)
      : (["#FFF8E7", "#F7EBCF", "#FFF8E7"] as const);

  const ink = isDark ? "#F5F2EA" : colors.text;
  const muted = isDark ? "rgba(245,242,234,0.82)" : colors.textMuted;
  const gold = isDark ? "#E6B74A" : colors.brandText;
  const ruleColor = isDark
    ? "rgba(230,183,74,0.26)"
    : "rgba(184,134,11,0.30)";
  const footerLink = isDark ? "rgba(230,183,74,0.92)" : colors.brandText;
  const labelTracking = contentLanguage === "en" ? 2.4 : 0;

  const cornerStyle = {
    width: 300,
    height: 300,
    opacity: isDark ? 0.26 : 0.4,
  };

  return (
    <LinearGradient colors={gradient} style={styles.card}>
      <Image
        pointerEvents="none"
        source={VERSE_PARCHMENT}
        style={[styles.parchment, { opacity: isDark ? 0.16 : 0.96 }]}
        resizeMode="cover"
        accessible={false}
      />
      <LinearGradient
        pointerEvents="none"
        colors={
          isDark
            ? [
                "rgba(255,255,255,0.04)",
                "rgba(0,0,0,0)",
                "rgba(0,0,0,0.22)",
              ]
            : [
                "rgba(255,255,255,0.20)",
                "rgba(255,255,255,0.02)",
                "rgba(184,134,11,0.05)",
              ]
        }
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Image
        pointerEvents="none"
        source={CORNER_MANDALA}
        style={[styles.cornerTopLeft, cornerStyle]}
        resizeMode="contain"
        accessible={false}
      />
      <Image
        pointerEvents="none"
        source={CORNER_MANDALA}
        style={[styles.cornerTopRight, cornerStyle]}
        resizeMode="contain"
        accessible={false}
      />
      <Image
        pointerEvents="none"
        source={CORNER_MANDALA}
        style={[styles.cornerBottomRight, cornerStyle]}
        resizeMode="contain"
        accessible={false}
      />

      <View
        style={[
          styles.content,
          { paddingHorizontal: m.padX, paddingVertical: m.padY },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <Image
              source={BRAND_DIYA}
              style={{ width: m.logo, height: m.logo }}
              resizeMode="contain"
              accessible={false}
            />
            <Text
              style={[
                styles.appName,
                { color: gold, fontSize: m.app, lineHeight: m.app * 1.25 },
              ]}
            >
              {getAppTitle(contentLanguage)}
            </Text>
          </View>
          <Text
            style={[
              styles.title,
              { color: ink, fontSize: m.title, lineHeight: m.title * 1.16 },
            ]}
          >
            {title}
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: gold, fontSize: m.subtitle, lineHeight: m.subtitle * 1.3 },
            ]}
          >
            {subtitle}
          </Text>
        </View>

        <View style={styles.ruleRow}>
          <View style={[styles.ruleLine, { backgroundColor: ruleColor }]} />
          <View style={[styles.diamond, { backgroundColor: gold }]} />
          <View style={[styles.ruleLine, { backgroundColor: ruleColor }]} />
        </View>

        {!!sloka && (
          <View style={[styles.section, styles.slokaSection]}>
            <Text
              style={[
                styles.sectionLabel,
                {
                  color: gold,
                  fontSize: m.label,
                  letterSpacing: labelTracking,
                },
              ]}
            >
              {translate(contentLanguage, "shareCard.sloka")}
            </Text>
            <Text
              style={[
                styles.slokaBody,
                {
                  color: ink,
                  fontSize: m.sloka,
                  lineHeight: m.slokaLine,
                  fontStyle: contentLanguage === "en" ? "italic" : "normal",
                },
              ]}
            >
              {sloka}
            </Text>
          </View>
        )}

        {!!sloka && !!meaning && (
          <Image
            source={FILIGREE}
            style={[styles.filigree, { width: m.divider, tintColor: gold }]}
            resizeMode="contain"
            accessible={false}
          />
        )}

        {!!meaning && (
          <View style={styles.section}>
            <Text
              style={[
                styles.sectionLabel,
                {
                  color: gold,
                  fontSize: m.label,
                  letterSpacing: labelTracking,
                  textAlign: "center",
                },
              ]}
            >
              {translate(contentLanguage, "shareCard.meaning")}
            </Text>
            <Text
              style={[
                styles.meaningBody,
                {
                  color: ink,
                  fontSize: m.meaning,
                  lineHeight: m.meaningLine,
                },
              ]}
            >
              {meaning}
            </Text>
          </View>
        )}

        <View style={[styles.footer, { borderTopColor: ruleColor }]}>
          <Text
            style={[
              styles.footerText,
              { color: muted, fontSize: m.footer, lineHeight: m.footer * 1.3 },
            ]}
          >
            {translate(contentLanguage, "shareCard.readMore")}
          </Text>
          {!!link && (
            <Text
              style={[
                styles.footerLink,
                {
                  color: footerLink,
                  fontSize: m.linkSize,
                  lineHeight: m.linkSize * 1.35,
                },
              ]}
            >
              {link}
            </Text>
          )}
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 48,
    overflow: "hidden",
  },
  parchment: {
    position: "absolute",
    left: 0,
    top: 0,
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
  },
  cornerTopLeft: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  cornerTopRight: {
    position: "absolute",
    top: 0,
    right: 0,
    transform: [{ scaleX: -1 }],
  },
  cornerBottomRight: {
    position: "absolute",
    right: 0,
    bottom: 0,
    transform: [{ scaleX: -1 }, { scaleY: -1 }],
  },
  content: {
    flex: 1,
    justifyContent: "center",
  },
  header: {
    alignItems: "center",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  appName: {
    fontWeight: "700",
  },
  title: {
    fontWeight: "700",
    textAlign: "center",
    marginTop: 18,
  },
  subtitle: {
    fontWeight: "600",
    textAlign: "center",
    marginTop: 4,
  },
  ruleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 26,
    marginBottom: 4,
  },
  ruleLine: {
    flex: 1,
    height: 1.5,
  },
  diamond: {
    width: 12,
    height: 12,
    transform: [{ rotate: "45deg" }],
  },
  section: {
    marginTop: 18,
  },
  slokaSection: {
    alignItems: "center",
  },
  sectionLabel: {
    fontWeight: "700",
    textTransform: "uppercase",
    marginBottom: 14,
  },
  slokaBody: {
    textAlign: "center",
    alignSelf: "stretch",
  },
  meaningBody: {
    textAlign: "left",
    alignSelf: "stretch",
  },
  filigree: {
    height: 34,
    alignSelf: "center",
    marginVertical: 18,
  },
  footer: {
    marginTop: 36,
    borderTopWidth: 1.5,
    paddingTop: 22,
    alignItems: "center",
  },
  footerText: {},
  footerLink: {
    marginTop: 6,
  },
});

export default ShareCard;

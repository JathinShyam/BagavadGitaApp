import React from "react";
import { View, StyleSheet } from "react-native";
import { Text } from "react-native-paper";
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

/**
 * The card follows the active light/dark/glass theme. Glass is captured as a
 * warm opaque card (not a blurred screenshot) so the shared image stays legible
 * everywhere it is viewed.
 */
export function ShareCard({ title, subtitle, sloka, meaning, link }: Props) {
  const { contentLanguage } = useTranslation();
  const { colors, isDark, isGlass } = useAppTheme();

  const gradient = isDark
    ? (["#1B1302", "#2E2410", "#0B0A09"] as const)
    : isGlass
      ? (["#FCF7ED", "#F1E8D8", "#EDE1CF"] as const)
      : (["#FFF8E7", "#F7EBCF", "#FFF8E7"] as const);

  const ink = isDark ? "#FFFFFF" : colors.text;
  const muted = isDark ? "rgba(245,242,234,0.9)" : colors.textMuted;
  const gold = isDark ? "#E6B74A" : colors.brandText;
  const blockBackground = isDark
    ? "rgba(255,255,255,0.08)"
    : "rgba(184,134,11,0.10)";
  const footerText = isDark ? "rgba(255,255,255,0.85)" : colors.textMuted;
  const footerLink = isDark ? "rgba(255,255,255,0.65)" : colors.brandText;

  return (
    <LinearGradient colors={gradient} style={styles.card}>
      <View style={styles.header}>
        <Text style={[styles.appName, { color: gold }]}>
          {getAppTitle(contentLanguage)}
        </Text>
        <Text style={[styles.title, { color: ink }]}>{title}</Text>
        <Text style={[styles.subtitle, { color: muted }]}>{subtitle}</Text>
      </View>

      {!!sloka && (
        <View style={[styles.block, { backgroundColor: blockBackground }]}>
          <Text style={[styles.blockTitle, { color: gold }]}>
            {translate(contentLanguage, "shareCard.sloka")}
          </Text>
          <Text style={[styles.blockBody, styles.blockSloka, { color: ink }]}>
            {sloka}
          </Text>
        </View>
      )}

      {!!meaning && (
        <View style={[styles.block, { backgroundColor: blockBackground }]}>
          <Text style={[styles.blockTitle, { color: gold }]}>
            {translate(contentLanguage, "shareCard.meaning")}
          </Text>
          <Text style={[styles.blockBody, { color: ink }]}>{meaning}</Text>
        </View>
      )}

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: footerText }]}>
          {translate(contentLanguage, "shareCard.readMore")}
        </Text>
        {!!link && (
          <Text style={[styles.footerLink, { color: footerLink }]}>{link}</Text>
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 1080,
    height: 1920,
    padding: 80,
    justifyContent: "space-between",
    borderRadius: 48,
  },
  header: {},
  appName: { fontSize: 28, marginBottom: 16 },
  title: { fontSize: 54, fontWeight: "700", marginBottom: 12 },
  subtitle: { fontSize: 30 },
  block: {
    borderRadius: 28,
    padding: 36,
    marginTop: 28,
  },
  blockTitle: { fontSize: 26, marginBottom: 12 },
  blockBody: {
    fontFamily: "Literata_400Regular",
    fontSize: 30,
    lineHeight: 46,
  },
  blockSloka: {
    fontFamily: "Literata_400Regular_Italic",
  },
  footer: { alignItems: "center", marginTop: 40 },
  footerText: { fontSize: 26 },
  footerLink: {
    fontSize: 22,
    marginTop: 10,
    letterSpacing: 0.5,
  },
});

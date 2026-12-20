import { useCallback, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";

import { useAppTheme } from "@/hooks/useAppTheme";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { PressableScale } from "@/components/ui/PressableScale";
import { VerseAudioPlayer } from "@/components/verse/VerseAudioPlayer";
import { haptics } from "@/lib/haptics";
import { normalizeProse } from "@/lib/prose";
import { splitFirstGrapheme } from "@/lib/grapheme";
import {
  getVerseCommentary,
  getVerseMeaning,
  getVerseSloka,
  getVerseWordMeanings,
} from "@/lib/verse-content";
import {
  GlassTokens,
  glassRuleHairline,
} from "@/theme/design-tokens";
import type { Verse } from "@/types";

const LOTUS = require("../../assets/images/lotus-simple.png");
const FILIGREE = require("../../assets/images/filigree-swirl.png");
const VERSE_PARCHMENT = require("../../assets/images/verse-parchment.png");
const CORNER_MANDALA = require("../../assets/images/verse-corner-mandala.png");

type Props = {
  verse: Verse;
  /** Continuous vertical reader: each folio is its own card/separator. */
  vertical?: boolean;
  defaultCommentaryOpen?: boolean;
  /** Double-tap on the verse/sloka header toggles saved state. */
  onToggleSave?: () => void;
};

/**
 * One complete verse folio: kicker, sloka, recitation, meaning, word meanings
 * and commentary. Shared by the swipe reader and the continuous vertical view
 * so both modes show the exact same detail.
 */
export function VerseFolioBody({
  verse,
  vertical = false,
  defaultCommentaryOpen = true,
  onToggleSave,
}: Props) {
  const { colors, isGlass, isDark } = useAppTheme();
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const [wordsOpen, setWordsOpen] = useState(false);
  const [commentaryOpen, setCommentaryOpen] = useState(defaultCommentaryOpen);

  const sloka = getVerseSloka(verse, language);
  const meaning = getVerseMeaning(verse, language);
  const commentary = normalizeProse(getVerseCommentary(verse, language));
  const words = getVerseWordMeanings(verse, language);
  const { first, rest } = splitFirstGrapheme(meaning);

  const ruleColor = isGlass
    ? glassRuleHairline
    : colors.outline + "47";

  const handleDoubleTap = useCallback(() => {
    if (!onToggleSave) return;
    haptics.medium();
    onToggleSave();
  }, [onToggleSave]);
  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDelay: 320,
    maxDuration: 280,
    onActivate: () => {
      "worklet";
      scheduleOnRN(handleDoubleTap);
    },
  });

  return (
    <View
      style={[
        styles.body,
        vertical && styles.verticalBody,
        isGlass && styles.glassBody,
        isGlass && vertical && styles.glassVerticalBody,
        isDark && styles.darkBody,
        isDark && vertical && styles.darkVerticalBody,
        { borderColor: isGlass ? GlassTokens.border : colors.cardBorder },
      ]}
    >
      <View
        style={[
          styles.hero,
          {
            borderBottomColor: isGlass
              ? "rgba(184, 134, 11, 0.20)"
              : "rgba(230, 183, 74, 0.18)",
          },
        ]}
      >
      <Image
        pointerEvents="none"
        source={VERSE_PARCHMENT}
        style={[styles.parchment, { opacity: isDark ? 0.16 : 0.96 }]}
        resizeMode="cover"
        accessible={false}
      />
      {isGlass ? (
        <LinearGradient
          pointerEvents="none"
          colors={GlassTokens.sheen}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <LinearGradient
          pointerEvents="none"
          colors={[
            "rgba(255,255,255,0.05)",
            "rgba(255,255,255,0)",
            "rgba(0,0,0,0.18)",
          ]}
          locations={[0, 0.5, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      <Image
        pointerEvents="none"
        source={CORNER_MANDALA}
        style={[
          styles.corner,
          styles.cornerTopLeft,
          { opacity: isDark ? 0.32 : 0.62 },
        ]}
        resizeMode="contain"
        accessible={false}
      />
      <Image
        pointerEvents="none"
        source={CORNER_MANDALA}
        style={[
          styles.corner,
          styles.cornerTopRight,
          { opacity: isDark ? 0.32 : 0.62 },
        ]}
        resizeMode="contain"
        accessible={false}
      />
      <Image
        pointerEvents="none"
        source={CORNER_MANDALA}
        style={[
          styles.corner,
          styles.cornerBottomRight,
          { opacity: isDark ? 0.32 : 0.62 },
        ]}
        resizeMode="contain"
        accessible={false}
      />
      <GestureDetector gesture={doubleTap}>
        <View style={styles.verseTapArea}>
      <Image
        source={LOTUS}
        style={[styles.lotus, { tintColor: colors.primary }]}
        resizeMode="contain"
      />
      <Text
        style={[
          styles.sloka,
          {
            color: colors.text,
            fontStyle: language === "en" ? "italic" : "normal",
            fontSize: language === "en" ? 22 : 21,
            lineHeight: language === "en" ? 36 : 35,
          },
        ]}
      >
        {sloka}
      </Text>
      <Text
        style={[
          styles.colophon,
          {
            color: colors.brandText,
            fontWeight: "700",
          },
        ]}
      >
        || {verse.chapter}.{verse.verse_number} ||
      </Text>
      <Image
        source={FILIGREE}
        style={[styles.filigree, { tintColor: colors.primary }]}
        resizeMode="contain"
      />
        </View>
      </GestureDetector>

      <VerseAudioPlayer verseId={verse.id} />
      </View>

      <Text
        style={[
          styles.meaning,
          {
            color: colors.text,
            lineHeight: language === "en" ? 18.5 : 21,
          },
        ]}
      >
        <Text
          style={[
            styles.dropCap,
            {
              color: colors.brandText,
              fontSize: language === "en" ? 34 : 30,
              lineHeight: language === "en" ? 24 : 32,
            },
          ]}
        >
          {first}
        </Text>
        {rest}
      </Text>

      <View style={[styles.drawer, { borderTopColor: ruleColor }]}>
        <PressableScale
          onPress={() => {
            haptics.selection();
            setWordsOpen((value) => !value);
          }}
          style={styles.drawerTrigger}
          accessibilityRole="button"
          accessibilityState={{ expanded: wordsOpen }}
          aria-expanded={wordsOpen}
          accessibilityLabel={
            wordsOpen
              ? t("verse.collapseWordsA11y")
              : t("verse.expandWordsA11y")
          }
        >
          <Text
            style={[
              styles.drawerLabel,
              { color: colors.brandText, fontWeight: "600" },
            ]}
          >
            {t("verse.wordByWord")} ({words.length})
          </Text>
          <View style={styles.drawerAction}>
            <Text style={[styles.drawerMeta, { color: colors.textMuted }]}>
              {wordsOpen ? t("verse.hide") : t("verse.show")}
            </Text>
            <Ionicons
              name={wordsOpen ? "chevron-up" : "chevron-down"}
              size={16}
              color={colors.textMuted}
              accessible={false}
            />
          </View>
        </PressableScale>
        {wordsOpen ? (
          <View style={[styles.wordGrid, { borderTopColor: ruleColor }]}>
            {words.map((item, index) => (
              <View
                key={`${item.word}-${index}`}
                style={[
                  styles.wordCell,
                  {
                    borderBottomColor: ruleColor,
                    borderRightColor: ruleColor,
                    borderRightWidth: index % 2 === 0 ? StyleSheet.hairlineWidth : 0,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.wordSanskrit,
                    { color: colors.text, fontWeight: "600" },
                  ]}
                >
                  {item.word}
                </Text>
                <Text style={[styles.wordGloss, { color: colors.textMuted }]}>
                  {item.meaning}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <View style={[styles.drawer, { borderTopColor: ruleColor }]}>
        <PressableScale
          onPress={() => {
            haptics.selection();
            setCommentaryOpen((value) => !value);
          }}
          style={styles.drawerTrigger}
          accessibilityRole="button"
          accessibilityState={{ expanded: commentaryOpen }}
          aria-expanded={commentaryOpen}
          accessibilityLabel={
            commentaryOpen
              ? t("verse.collapseCommentaryA11y")
              : t("verse.expandCommentaryA11y")
          }
        >
          <Text
            style={[
              styles.drawerLabel,
              { color: colors.brandText, fontWeight: "600" },
            ]}
          >
            {t("verse.commentary")}
          </Text>
          <View style={styles.drawerAction}>
            <Text style={[styles.drawerMeta, { color: colors.textMuted }]}>
              {commentaryOpen ? t("verse.hide") : t("common.read")}
            </Text>
            <Ionicons
              name={commentaryOpen ? "chevron-up" : "chevron-down"}
              size={16}
              color={colors.textMuted}
              accessible={false}
            />
          </View>
        </PressableScale>
        {commentaryOpen ? (
          <Text
            style={[
              styles.commentary,
              { color: colors.text },
            ]}
          >
            {commentary}
          </Text>
        ) : null}
      </View>


    </View>
  );
}

const styles = StyleSheet.create({
  body: {},
  verticalBody: {
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  glassBody: {
    marginTop: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: GlassTokens.border,
    borderRadius: 22,
    backgroundColor: GlassTokens.surface,
    overflow: "hidden",
    shadowColor: "#4A3520",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 26,
  },
  glassVerticalBody: {
    marginTop: 0,
    marginBottom: 12,
    borderBottomWidth: 0,
  },
  darkBody: {
    marginTop: 10,
    padding: 16,
    borderWidth: 1,
    borderRadius: 22,
    backgroundColor: "rgba(20, 18, 16, 0.78)",
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 26,
  },
  darkVerticalBody: {
    marginTop: 0,
    marginBottom: 12,
    borderBottomWidth: 0,
  },
  hero: {
    position: "relative",
    marginHorizontal: -16,
    marginTop: -16,
    paddingHorizontal: 16,
    paddingTop: 16,
    overflow: "hidden",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  parchment: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  corner: {
    position: "absolute",
    width: 112,
    height: 114,
  },
  cornerTopLeft: {
    top: -1,
    left: -1,
  },
  cornerTopRight: {
    top: -1,
    right: -1,
    transform: [{ scaleX: -1 }],
  },
  cornerBottomRight: {
    right: -1,
    bottom: -1,
    transform: [{ scaleX: -1 }, { scaleY: -1 }],
  },
  verseTapArea: {
    alignSelf: "stretch",
  },
  lotus: {
    width: 26,
    height: 24,
    alignSelf: "center",
    marginVertical: 6,
  },
  sloka: {
    textAlign: "center",
    letterSpacing: 0,
    marginTop: 10,
    marginBottom: 8,
  },
  colophon: {
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 6,
  },
  filigree: {
    width: 160,
    height: 20,
    alignSelf: "center",
    marginVertical: 6,
  },
  meaning: {
    fontSize: 16.5,
    lineHeight: 18.5,
    letterSpacing: 0,
    marginBottom: 8,
  },
  dropCap: {
    fontSize: 34,
    fontWeight: "700",
    lineHeight: 30,
  },
  drawer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
  },
  drawerTrigger: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  drawerLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  drawerAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  drawerMeta: {
    fontSize: 12,
    fontWeight: "700",
  },
  wordGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 10,
  },
  wordCell: {
    width: "50%",
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  wordSanskrit: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 2,
  },
  wordGloss: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  commentary: {
    marginTop: 10,
    fontSize: 14.5,
    lineHeight: 25.5,
  },
});

export default VerseFolioBody;

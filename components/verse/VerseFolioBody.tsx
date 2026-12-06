import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { useAppTheme } from "@/hooks/useAppTheme";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { useAudioQueue } from "@/context/audio-queue-context";
import { tracking } from "@/lib/i18n";
import { getDisplayFont } from "@/lib/display-font";
import { getScriptureFont } from "@/lib/scripture-font";
import { getReadingFont } from "@/lib/reading-font";
import { normalizeProse } from "@/lib/prose";
import { getVerseTag } from "@/lib/verse-tags";
import { getChapterTitle } from "@/lib/chapter-content";
import {
  getVerseCommentary,
  getVerseMeaning,
  getVerseSloka,
  getVerseWordMeanings,
} from "@/lib/verse-content";
import { glassRuleHairline, uiBold } from "@/theme/design-tokens";
import type { Verse } from "@/types";

const LOTUS = require("../../assets/images/lotus-simple.png");
const FILIGREE = require("../../assets/images/filigree-swirl.png");

function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

type Props = {
  verse: Verse;
  saved?: boolean;
  /** Continuous vertical reader: each folio is its own card/separator. */
  vertical?: boolean;
  defaultCommentaryOpen?: boolean;
};

/**
 * One complete verse folio: kicker, sloka, recitation, meaning, word meanings
 * and commentary. Shared by the swipe reader and the continuous vertical view
 * so both modes show the exact same detail.
 */
export function VerseFolioBody({
  verse,
  saved = false,
  vertical = false,
  defaultCommentaryOpen = true,
}: Props) {
  const { colors, isGlass } = useAppTheme();
  const { language, uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const {
    currentVerseId,
    playing,
    progressMs,
    durationMs,
    playVerse,
    toggle,
  } = useAudioQueue();
  const [wordsOpen, setWordsOpen] = useState(false);
  const [commentaryOpen, setCommentaryOpen] = useState(defaultCommentaryOpen);

  const sloka = getVerseSloka(verse, language);
  const meaning = getVerseMeaning(verse, language);
  const commentary = normalizeProse(getVerseCommentary(verse, language));
  const words = getVerseWordMeanings(verse, language);
  const tag = getVerseTag(verse.id) ?? getChapterTitle(verse.chapter, language);
  const active = currentVerseId === verse.id;
  const isPlaying = active && playing;
  const progress =
    active && durationMs > 0 ? Math.min(1, progressMs / durationMs) : 0;
  const durationLabel =
    active && durationMs > 0 ? formatClock(durationMs) : "0:26";
  const first = meaning.slice(0, 1);
  const rest = meaning.slice(1);

  const ruleColor = isGlass
    ? glassRuleHairline
    : colors.outline + "47";
  return (
    <View
      style={[
        styles.body,
        vertical && styles.verticalBody,
        vertical && !isGlass && { borderBottomColor: ruleColor },
        isGlass && styles.glassBody,
        isGlass && vertical && styles.glassVerticalBody,
      ]}
    >
      {isGlass ? (
        <LinearGradient
          pointerEvents="none"
          colors={[
            "rgba(255,255,255,0.36)",
            "rgba(255,255,255,0.03)",
            "rgba(202,232,226,0.10)",
          ]}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View style={styles.kickerRow}>
        <Text
          style={[
            styles.kicker,
            {
              color: colors.brandText,
              letterSpacing: tracking(uiLanguage, 0.7),
              textTransform: uiLanguage === "en" ? "uppercase" : "none",
            },
          ]}
        >
          {t("verse.kicker", {
            chapter: verse.chapter,
            verse: verse.verse_number,
            tag,
          })}
        </Text>
        {saved ? (
          <Ionicons name="bookmark" size={14} color={colors.streakFlame} />
        ) : null}
      </View>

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
            fontFamily: getScriptureFont(language),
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
            fontFamily: getDisplayFont(language, "bold"),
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

      <View
        style={[
          styles.recitation,
          {
            backgroundColor: isGlass ? "transparent" : colors.surface,
            borderTopColor: ruleColor,
            borderBottomColor: ruleColor,
          },
        ]}
      >
        <Pressable
          onPress={() => {
            if (active) toggle();
            else playVerse(verse.id);
          }}
          style={[styles.playRound, { backgroundColor: colors.brandText }]}
          accessibilityRole="button"
          accessibilityLabel={
            isPlaying ? t("audio.pauseA11y") : t("audio.playA11y")
          }
        >
          <Ionicons
            name={isPlaying ? "pause" : "play"}
            size={16}
            color={colors.onPrimary}
          />
        </Pressable>
        <View style={styles.recitationBody}>
          <View style={styles.recitationTop}>
            <Text style={[styles.recitationLabel, { color: colors.textMuted }]}>
              {t("audio.sanskritRecitation")}
            </Text>
            <Text style={[styles.recitationLabel, { color: colors.textMuted }]}>
              {durationLabel}
            </Text>
          </View>
          <View style={[styles.audioTrack, { backgroundColor: ruleColor }]}>
            <View
              style={[
                styles.audioFill,
                { backgroundColor: colors.brandText, width: `${progress * 100}%` },
              ]}
            />
          </View>
        </View>
      </View>

      <Text
        style={[
          styles.meaning,
          { color: colors.text, fontFamily: getReadingFont(language) },
        ]}
      >
        <Text style={[styles.dropCap, { color: colors.brandText }]}>{first}</Text>
        {rest}
      </Text>

      <View style={[styles.drawer, { borderTopColor: ruleColor }]}>
        <Pressable
          onPress={() => setWordsOpen((value) => !value)}
          style={styles.drawerTrigger}
          accessibilityRole="button"
          accessibilityState={{ expanded: wordsOpen }}
          aria-expanded={wordsOpen}
        >
          <Text
            style={[
              styles.drawerLabel,
              { color: colors.brandText, fontFamily: getDisplayFont(uiLanguage, "semi") },
            ]}
          >
            {t("verse.wordByWord")} ({words.length})
          </Text>
          <Text style={[styles.drawerMeta, { color: colors.textMuted }]}>
            {wordsOpen
              ? `${t("verse.hide")} ▲`
              : `${t("verse.show")} ▼`}
          </Text>
        </Pressable>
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
                    { color: colors.text, fontFamily: "Literata_600SemiBold" },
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
        <Pressable
          onPress={() => setCommentaryOpen((value) => !value)}
          style={styles.drawerTrigger}
          accessibilityRole="button"
          accessibilityState={{ expanded: commentaryOpen }}
          aria-expanded={commentaryOpen}
        >
          <Text
            style={[
              styles.drawerLabel,
              { color: colors.brandText, fontFamily: getDisplayFont(uiLanguage, "semi") },
            ]}
          >
            {t("verse.commentary")}
          </Text>
          <Text style={[styles.drawerMeta, { color: colors.textMuted }]}>
            {commentaryOpen
              ? `${t("verse.hide")} ▲`
              : `${t("common.read")} ▼`}
          </Text>
        </Pressable>
        {commentaryOpen ? (
          <Text
            style={[
              styles.commentary,
              { color: colors.text, fontFamily: getReadingFont(language) },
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
    borderColor: "rgba(255,255,255,0.75)",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.36)",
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
  kickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 6,
  },
  kicker: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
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
  recitation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 10,
    marginBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  playRound: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  recitationBody: {
    flex: 1,
  },
  recitationTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  recitationLabel: {
    fontSize: 11,
    ...uiBold,
  },
  audioTrack: {
    height: 4,
    borderRadius: 999,
    overflow: "hidden",
  },
  audioFill: {
    height: "100%",
    borderRadius: 999,
  },
  meaning: {
    fontSize: 16.5,
    lineHeight: 28,
    letterSpacing: 0,
    marginBottom: 14,
  },
  dropCap: {
    fontFamily: "PlayfairDisplay_700Bold",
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
  drawerMeta: {
    fontSize: 12,
    ...uiBold,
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

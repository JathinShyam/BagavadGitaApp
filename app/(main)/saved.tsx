import { useCallback, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Text } from "react-native-paper";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { ScreenShell, SCREEN_BOTTOM_PADDING } from "@/components/layout/ScreenShell";
import { useAppTheme } from "@/hooks/useAppTheme";
import { uiBold } from "@/theme/design-tokens";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { tracking } from "@/lib/i18n";
import { getDisplayFont } from "@/lib/display-font";
import { getScriptureFont } from "@/lib/scripture-font";
import { getReadingFont } from "@/lib/reading-font";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { ROUTES } from "@/constants/routes";
import { getVerseById } from "@/data/verses/verse-catalog";
import { getVerseMeaning, getVerseSloka } from "@/lib/verse-content";
import { getAllVerseNotes, setVerseNote } from "@/lib/verse-notes";
import { getVerseForDate } from "@/lib/daily-verse";
import type { VerseNotes } from "@/types";

const CHARIOT = require("../../assets/images/saved-chariot-lineart.png");

type SavedVerse = {
  id: string;
  chapter: number;
  verse_number: string;
  sloka?: string;
  teluguSloka?: string;
  meaning?: string;
};

type Entry = SavedVerse & { note?: string };

export default function SavedScreen() {
  const { colors, isGlass } = useAppTheme();
  const { language, uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [notes, setNotes] = useState<VerseNotes>({});
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [draft, setDraft] = useState("");

  const load = useCallback(async () => {
    let saved: SavedVerse[] = [];
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_VERSES);
      saved = raw ? (JSON.parse(raw) as SavedVerse[]) : [];
    } catch {
      saved = [];
    }
    const storedNotes = await getAllVerseNotes();
    setNotes(storedNotes);
    const seen = new Set(saved.map((item) => item.id));
    const noteOnly = Object.entries(storedNotes)
      .filter(([id]) => !seen.has(id))
      .map(([id, note]) => {
        const verse = getVerseById(id);
        return {
          id,
          chapter: verse?.chapter ?? Number(id.split("-")[0]),
          verse_number: verse?.verse_number ?? id.split("-").slice(1).join("-"),
          note: note.text,
        };
      });
    setEntries([
      ...saved.map((item) => ({ ...item, note: storedNotes[item.id]?.text })),
      ...noteOnly,
    ]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => {});
    }, [load])
  );

  const openEdit = (entry: Entry) => {
    haptics.light();
    setEditing({ id: entry.id, text: notes[entry.id]?.text ?? entry.note ?? "" });
    setDraft(notes[entry.id]?.text ?? entry.note ?? "");
  };

  const saveNote = async () => {
    if (!editing) return;
    await setVerseNote(editing.id, draft);
    setEditing(null);
    await load();
  };

  const today = getVerseForDate(new Date(), language);

  return (
    <ScreenShell>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          {entries.length > 0 ? (
            <Image
              source={CHARIOT}
              style={[styles.headerArt, { tintColor: colors.primary }]}
              resizeMode="contain"
            />
          ) : null}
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
            {t("saved.eyebrow")}
          </Text>
          <Text
            style={[
              styles.title,
              { color: colors.text, fontFamily: getDisplayFont(uiLanguage, "bold") },
            ]}
          >
            {t("saved.commonplaceTitle")}
          </Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            {entries.length === 1
              ? t("saved.savedLeavesOne")
              : t("saved.savedLeaves", { count: entries.length })}
          </Text>
        </View>

        {entries.length === 0 ? (
          <View style={styles.empty}>
            <Image
              source={CHARIOT}
              style={[styles.chariot, { tintColor: colors.primary }]}
              resizeMode="contain"
            />
            <Text
              style={[
                styles.emptyTitle,
                { color: colors.text, fontFamily: getDisplayFont(uiLanguage, "bold") },
              ]}
            >
              {t("saved.emptyCommonplace")}
            </Text>
            <Pressable
              onPress={() => {
                if (today) router.push(ROUTES.verse(today.id));
              }}
              style={[styles.emptyCta, { backgroundColor: colors.brandText }]}
              accessibilityRole="button"
            >
              <Text style={[styles.emptyCtaText, { color: colors.onPrimary }]}>
                {t("home.readTodaysVerse")} →
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.list}>
            {entries.map((entry) => {
              const verse = getVerseById(entry.id);
              const sloka = verse
                ? getVerseSloka(verse, language)
                : (entry.sloka ?? entry.teluguSloka ?? "");
              const meaning = verse
                ? getVerseMeaning(verse, language)
                : (entry.meaning ?? "");
              const note = notes[entry.id]?.text ?? entry.note;
              return (
                <View
                  key={entry.id}
                  style={[
                    styles.entry,
                    {
                      backgroundColor: isGlass
                        ? "rgba(255,255,255,0.26)"
                        : colors.surface,
                      borderColor: isGlass
                        ? "rgba(255,255,255,0.6)"
                        : colors.outline + "47",
                    },
                  ]}
                >
                  <View style={styles.entryTop}>
                    <Text
                      style={[
                        styles.ref,
                        { color: colors.brandText, fontFamily: getDisplayFont(language, "bold") },
                      ]}
                    >
                      {t("common.chapterVerseN", {
                        chapter: entry.chapter,
                        verse: entry.verse_number,
                      })}
                    </Text>
                    <View style={styles.entryActions}>
                      <Pressable
                        onPress={() => openEdit(entry)}
                        style={[styles.editButton, { borderColor: colors.outline + "55" }]}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel={t("saved.editReflection")}
                      >
                        <Ionicons name="create-outline" size={14} color={colors.brandText} />
                      </Pressable>
                      <Pressable
                        onPress={() => router.push(ROUTES.verse(entry.id))}
                        style={[styles.openButton, { borderColor: colors.outline + "55" }]}
                        hitSlop={6}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.openText, { color: colors.text }]}>
                          {t("saved.openShort")}
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.sloka,
                      {
                        color: colors.text,
                        fontFamily: getScriptureFont(language),
                        fontStyle: language === "en" ? "italic" : "normal",
                      },
                    ]}
                  >
                    {sloka}
                  </Text>
                  <Text
                    style={[
                      styles.meaning,
                      { color: colors.text, fontFamily: getReadingFont(language) },
                    ]}
                  >
                    {meaning}
                  </Text>

                  {note ? (
                    <View
                      style={[
                        styles.note,
                        {
                        backgroundColor: isGlass
                          ? "rgba(255,255,255,0.12)"
                          : colors.background,
                        borderLeftColor: colors.streakFlame,
                      },
                      ]}
                    >
                      <View style={styles.noteLabel}>
                        <Ionicons name="create-outline" size={14} color={colors.streakFlame} />
                        <Text style={[styles.noteLabelText, { color: colors.streakFlame }]}>
                          {t("saved.personalReflection")}
                        </Text>
                      </View>
                      <Text style={[styles.noteText, { color: colors.text }]}>“{note}”</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={editing !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditing(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setEditing(null)}
            accessibilityLabel={t("common.close")}
          />
          <View style={[styles.sheet, { backgroundColor: colors.raised }]}>
            <View style={styles.sheetTop}>
              <View>
                <Text style={[styles.eyebrow, { color: colors.brandText }]}>
                  {t("saved.marginalia", {
                    ref: editing ? editing.id.replace("-", ".") : "",
                  })}
                </Text>
                <Text
                  style={[
                    styles.sheetTitle,
                    { color: colors.text, fontFamily: getDisplayFont(uiLanguage, "bold") },
                  ]}
                >
                  {t("saved.personalReflection")}
                </Text>
              </View>
              <Pressable
                onPress={() => setEditing(null)}
                style={[
                  styles.doneButton,
                  {
                    borderColor: isGlass
                      ? "rgba(255,255,255,0.9)"
                      : colors.outline + "55",
                  },
                ]}
                accessibilityRole="button"
              >
                <Text style={{ color: colors.text, fontSize: 11, ...uiBold }}>
                  {t("common.done")} ✓
                </Text>
              </Pressable>
            </View>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              multiline
              autoFocus
              placeholder={t("verse.reflectionPlaceholder")}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: isGlass
                    ? "rgba(255,255,255,0.8)"
                    : colors.outline + "8C",
                  backgroundColor: isGlass
                    ? "rgba(255,255,255,0.3)"
                    : colors.background,
                },
              ]}
            />
            <Pressable
              onPress={() => void saveNote()}
              style={[styles.saveButton, { backgroundColor: colors.brandText }]}
              accessibilityRole="button"
            >
              <Text style={{ color: colors.onPrimary, fontSize: 14, fontWeight: "700" }}>
                {t("common.save")}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 22,
    paddingBottom: SCREEN_BOTTOM_PADDING,
  },
  header: {
    paddingTop: 12,
    position: "relative",
  },
  headerArt: {
    position: "absolute",
    top: 0,
    right: -4,
    width: 92,
    height: 76,
    opacity: 0.3,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    marginTop: 2,
  },
  sub: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  empty: {
    paddingTop: 48,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 12,
  },
  chariot: {
    width: 130,
    height: 96,
    opacity: 0.6,
  },
  emptyTitle: {
    fontSize: 22,
    textAlign: "center",
  },
  emptyCta: {
    width: "100%",
    minHeight: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  emptyCtaText: {
    fontFamily: "PlayfairDisplay_700Bold",
    fontSize: 16,
    fontWeight: "700",
  },
  list: {
    flexDirection: "column",
  },
  entry: {
    padding: 14,
    borderWidth: 1,
    borderRadius: 16,
    marginBottom: 12,
  },
  entryTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
    gap: 8,
  },
  ref: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
  },
  entryActions: {
    flexDirection: "row",
    gap: 6,
  },
  editButton: {
    width: 32,
    height: 30,
    borderWidth: 1,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  openButton: {
    minHeight: 30,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  openText: {
    fontSize: 11,
    ...uiBold,
  },
  sloka: {
    fontSize: 18,
    lineHeight: 28,
    marginTop: 4,
    marginBottom: 8,
  },
  meaning: {
    fontSize: 15.5,
    lineHeight: 25.5,
  },
  note: {
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderLeftWidth: 2,
  },
  noteLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 2,
  },
  noteLabelText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  noteText: {
    fontSize: 13,
    lineHeight: 20,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 26,
  },
  glassSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    shadowColor: "#46371E",
    shadowOffset: { width: 0, height: -18 },
    shadowOpacity: 0.16,
    shadowRadius: 44,
    elevation: 16,
  },
  sheetTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 10,
  },
  sheetTitle: {
    fontSize: 21,
    fontWeight: "700",
    marginTop: 2,
  },
  doneButton: {
    minHeight: 30,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    minHeight: 116,
    maxHeight: 220,
    borderWidth: 1,
    padding: 12,
    fontFamily: "Literata_400Regular",
    fontSize: 14,
    lineHeight: 22,
    textAlignVertical: "top",
  },
  saveButton: {
    marginTop: 12,
    minHeight: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});

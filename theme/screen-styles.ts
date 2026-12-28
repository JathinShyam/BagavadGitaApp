import { StyleSheet } from "react-native";

import { Type } from "@/theme/design-tokens";

export const savedScreenStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
});

export const homeScreenStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 28,
  },
  shelfRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 14,
  },
});

export const chapterScreenStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 2,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
});

export const verseScreenStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  saveButton: {
    padding: 8,
  },
  // The app uses the platform system font; English sloka renders italic,
  // Indic scripts stay upright for proper conjunct shaping (BUG-026).
  teluguSlokaText: {
    ...Type.sloka,
    marginBottom: 12,
    textAlign: "center",
  },
  meaningStyle: {
    ...Type.body,
    textAlign: "left",
  },
  commentaryText: {
    ...Type.body,
    textAlign: "left",
  },
  navigationButtons: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  navButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
  },
  navButtonText: {
    ...Type.bodySm,
    fontWeight: "700",
  },
  audioContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 0,
    gap: 8,
    minHeight: 40,
  },
  audioPlayBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  audioMuteBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  slider: {
    flex: 1,
    height: 32,
    marginHorizontal: 2,
  },
  audioTime: {
    ...Type.caption,
    minWidth: 36,
    textAlign: "center",
    padding: 0,
  },
});

export default {
  savedScreenStyles,
  homeScreenStyles,
  chapterScreenStyles,
  verseScreenStyles,
};

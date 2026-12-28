import { useEffect, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Text } from "@/components/ui/AppText";
import { useContentLanguage } from "@/context/language-context";
import { getInputFont } from "@/lib/app-font";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import {
  Radius,
  Scrim,
  Spacing,
  Type,
  uiBold,
} from "@/theme/design-tokens";

type Props = {
  visible: boolean;
  /** Verse reference shown in the context line, e.g. "2.47". */
  reference: string;
  value: string;
  onChangeText: (text: string) => void;
  onClose: () => void;
  onSave: () => void;
  saveLabel: string;
  hint?: string;
  autoFocus?: boolean;
};

/**
 * One reflection sheet for the verse reader and the Saved treasury. Keeps
 * the same hierarchy, input surface and 44pt controls in both places.
 */
export function ReflectionSheet({
  visible,
  reference,
  value,
  onChangeText,
  onClose,
  onSave,
  saveLabel,
  hint,
  autoFocus = true,
}: Props) {
  const { colors, isDark } = useAppTheme();
  const { uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [backdropHeight, setBackdropHeight] = useState(0);

  useEffect(() => {
    if (!visible) {
      setKeyboardOpen(false);
      return;
    }
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, () => {
      setKeyboardOpen(true);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardOpen(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  // KeyboardAvoidingView reserves space above the keyboard in edge-to-edge
  // Android and iOS, and measures overlap against its own frame so an already
  // resized window never pushes the sheet off the top of the screen.
  const sheetMaxHeight =
    backdropHeight > 0 ? Math.max(0, backdropHeight - 20) : undefined;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.keyboardWrap}>
        <View
          style={[styles.backdrop, { backgroundColor: Scrim.default }]}
          onLayout={(event) =>
            setBackdropHeight(event.nativeEvent.layout.height)
          }
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityLabel={t("common.close")}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: isDark ? "#15130F" : "#FBF6EA",
                borderColor: isDark
                  ? "rgba(230, 183, 74, 0.26)"
                  : "rgba(184, 134, 11, 0.30)",
                shadowColor: isDark ? "#000000" : "#46371E",
                maxHeight: sheetMaxHeight,
                paddingBottom: keyboardOpen
                  ? 16
                  : Math.max(insets.bottom, 20) + 8,
              },
            ]}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              bounces={false}
              style={styles.sheetScroll}
              contentContainerStyle={styles.sheetScrollContent}
            >
          <View style={styles.top}>
            <View style={styles.topCopy}>
              <Text style={[styles.context, { color: colors.brandText }]}>
                {t("saved.marginalia", { ref: reference })}
              </Text>
              <Text
                style={[
                  styles.title,
                  { color: colors.text, fontWeight: "700" },
                ]}
              >
                {t("saved.personalReflection")}
              </Text>
            </View>
            <PressableScale
              onPress={() => {
                haptics.light();
                onClose();
              }}
              style={[styles.iconButton, { borderColor: colors.outline + "55" }]}
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
            >
              <Ionicons name="close" size={20} color={colors.text} accessible={false} />
            </PressableScale>
          </View>

          <TextInput
            value={value}
            onChangeText={onChangeText}
            multiline
            autoFocus={autoFocus}
            placeholder={t("verse.reflectionPlaceholder")}
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                color: colors.text,
                fontFamily: getInputFont(uiLanguage, value),
                borderColor: isDark
                  ? "rgba(230, 183, 74, 0.34)"
                  : "rgba(184, 134, 11, 0.44)",
                backgroundColor: isDark ? "#0F0D0B" : "#FFFDF8",
                outlineColor: colors.brandText,
              },
            ]}
          />
          {hint ? (
            <Text style={[styles.hint, { color: colors.textMuted }]}>{hint}</Text>
          ) : null}

          <PressableScale
            onPress={() => {
              haptics.light();
              onSave();
            }}
            style={[styles.saveButton, { backgroundColor: colors.brandText }]}
            accessibilityRole="button"
          >
            <Text style={[styles.saveLabel, { color: colors.onPrimary }]}>
              {saveLabel}
            </Text>
          </PressableScale>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  keyboardWrap: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: Radius.lg + 4,
    borderTopRightRadius: Radius.lg + 4,
    borderTopWidth: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.22,
    shadowRadius: 28,
    elevation: 24,
  },
  top: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  topCopy: {
    flex: 1,
    minWidth: 0,
  },
  context: {
    ...Type.caption,
  },
  title: {
    ...Type.heading,
    fontSize: 21,
    lineHeight: 27,
    marginTop: 2,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetScroll: {
    flexShrink: 1,
  },
  sheetScrollContent: {
    paddingBottom: 2,
  },
  input: {
    height: 132,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.sm,
    padding: Spacing.md,
    fontSize: 14.5,
    lineHeight: 23,
    textAlignVertical: "top",
  },
  hint: {
    ...Type.caption,
    marginTop: Spacing.xs,
  },
  saveButton: {
    marginTop: Spacing.md,
    minHeight: 48,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  saveLabel: {
    ...Type.label,
    ...uiBold,
    fontSize: 15,
  },
});

export default ReflectionSheet;

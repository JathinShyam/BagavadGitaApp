import React from "react";
import { Modal, Pressable, StyleSheet } from "react-native";
import { Text } from "@/components/ui/AppText";
import { Ionicons } from "@expo/vector-icons";

import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useTranslation } from "@/hooks/useTranslation";
import { Radius, Scrim, Type } from "@/theme/design-tokens";

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function WidgetNudgeModal({ visible, onClose }: Props) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Ionicons
            name="phone-portrait-outline"
            size={36}
            color={colors.brandText}
            accessible={false}
          />
          <Text
            style={[
              styles.title,
              { color: colors.brandText, fontWeight: "700" },
            ]}
          >
            {t("widgetNudge.title")}
          </Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            {t("widgetNudge.body")}
          </Text>
          <PressableScale
            onPress={onClose}
            style={[styles.btn, { backgroundColor: colors.brandText }]}
            accessibilityRole="button"
          >
            <Text style={{ color: colors.onPrimary, fontWeight: "700" }}>
              {t("widgetNudge.gotIt")}
            </Text>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Scrim.default,
    justifyContent: "center",
    padding: 24,
  },
  card: {
    borderRadius: Radius.md,
    padding: 22,
    gap: 12,
    alignItems: "center",
  },
  title: {
    ...Type.heading,
    fontSize: 20,
    textAlign: "center",
  },
  body: {
    ...Type.bodySm,
    textAlign: "center",
  },
  btn: {
    marginTop: 8,
    minHeight: 48,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
});

import { StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { ROUTES } from "@/constants/routes";
import {
  Radius,
  glassRuleStrong,
} from "@/theme/design-tokens";

type Props = {
  /** Optional override; defaults to back (or Home with no history). */
  onPress?: () => void;
  label?: string;
};

/** Compact 44pt pill for pushed folio screens. */
export function BackPill({ onPress, label }: Props) {
  const { colors, isGlass } = useAppTheme();
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <PressableScale
      onPress={() => {
        haptics.light();
        if (onPress) {
          onPress();
          return;
        }
        if (router.canGoBack()) router.back();
        else router.replace(ROUTES.home);
      }}
      style={[
        styles.pill,
        { borderColor: isGlass ? glassRuleStrong : colors.outline + "55" },
      ]}
      accessibilityRole="button"
      accessibilityLabel={label ?? t("common.back")}
    >
      <Ionicons
        name="arrow-back"
        size={16}
        color={colors.text}
        accessible={false}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.full,
  },});

export default BackPill;

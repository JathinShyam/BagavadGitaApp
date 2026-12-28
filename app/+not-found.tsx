import { Stack, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { Ionicons } from "@expo/vector-icons";

import { ScreenShell } from "@/components/layout/ScreenShell";
import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useTranslation } from "@/hooks/useTranslation";
import { ROUTES } from "@/constants/routes";
import { Radius, Spacing, Type } from "@/theme/design-tokens";

export default function NotFoundScreen() {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <>
      <Stack.Screen options={{ title: t("notFound.title") }} />
      <ScreenShell showTopBar={false}>
        <View style={styles.container}>
          <Ionicons
            name="compass-outline"
            size={40}
            color={colors.brandText}
            accessible={false}
          />
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              { color: colors.text, fontWeight: "700" },
            ]}
          >
            {t("notFound.body")}
          </Text>
          <PressableScale
            onPress={() => router.replace(ROUTES.home)}
            style={[styles.link, { backgroundColor: colors.brandText }]}
            accessibilityRole="button"
          >
            <Text style={[styles.linkText, { color: colors.onPrimary }]}>
              {t("notFound.goHome")}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={18}
              color={colors.onPrimary}
              accessible={false}
            />
          </PressableScale>
        </View>
      </ScreenShell>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  title: {
    ...Type.heading,
    fontSize: 22,
    lineHeight: 28,
    textAlign: "center",
  },
  link: {
    marginTop: Spacing.xs,
    minHeight: 48,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  linkText: {
    fontSize: 15,
    fontWeight: "700",
  },
});

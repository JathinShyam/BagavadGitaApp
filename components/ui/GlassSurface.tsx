import React from "react";
import { StyleSheet, View, type ViewProps, type StyleProp, type ViewStyle } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";

import { useAppTheme } from "@/hooks/useAppTheme";

type Props = ViewProps & {
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  radius?: number;
  children?: React.ReactNode;
};

/**
 * Liquid-Glass surface for the optional Glass theme.
 *
 * React Native has no CSS `backdrop-filter`; expo-blur provides the native
 * equivalent. When the reader turns on Reduce Transparency (or on platforms
 * where blur is unavailable), this falls back to an opaque raised surface so
 * text stays readable.
 */
export function GlassSurface({
  style,
  intensity = 48,
  radius = 20,
  children,
  ...rest
}: Props) {
  const { colors, isGlass, reduceTransparency } = useAppTheme();
  const fallback = !isGlass || reduceTransparency;

  if (fallback) {
    return (
      <View
        {...rest}
        style={[
          {
            // Reduce Transparency gets an opaque surface; normal Glass keeps
            // the translucent raised token even without a native blur target.
            backgroundColor: isGlass
              ? reduceTransparency
                ? "#F7F2E7"
                : colors.raised
              : colors.surface,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: colors.cardBorder,
            borderRadius: radius,
            overflow: "hidden",
            ...(isGlass && !reduceTransparency
              ? {
                  shadowColor: "#4A3520",
                  shadowOffset: { width: 0, height: 10 },
                  shadowOpacity: 0.16,
                  shadowRadius: 24,
                  elevation: 6,
                }
              : null),
          },
          style,
        ]}
      >
        {isGlass && !reduceTransparency ? (
          <LinearGradient
            pointerEvents="none"
            colors={["rgba(255,255,255,0.58)", "rgba(255,255,255,0.22)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {children}
      </View>
    );
  }

  return (
    <View
      {...rest}
      style={[
        styles.shell,
        {
          borderRadius: radius,
          borderColor: "rgba(255,255,255,0.82)",
        },
        style,
      ]}
    >
      <BlurView
        intensity={intensity}
        tint="default"
        // Android's SDK 58 BlurTargetView path crashed the RenderThread when
        // wrapping the navigator, so Android keeps the documented translucent
        // fallback. iOS still gets the native blur.
        blurMethod="none"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(255,255,255,0.20)", "rgba(255,255,255,0.05)"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[styles.highlight, { borderColor: "rgba(255,255,255,0.72)" }]}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: "hidden",
    borderWidth: 1,
    shadowColor: "#4A3520",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 28,
    elevation: 6,
  },
  highlight: {
    ...StyleSheet.absoluteFill,
    margin: 1,
    borderRadius: 999,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

export default GlassSurface;

import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useAppTheme } from "@/hooks/useAppTheme";

/** Liquid-glass light-theme canvas: warm cream + peach, teal and rose washes. */
export function GlassGradientBackdrop() {
  const { isGlass, isDark } = useAppTheme();
  if (isDark) {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <LinearGradient
          colors={["#0C0D10", "#08090B", "#050608"]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={[
            "rgba(230,183,74,0.16)",
            "rgba(230,183,74,0)",
            "rgba(230,183,74,0)",
          ]}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.92, y: 0.92 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={[
            "rgba(174,181,193,0)",
            "rgba(174,181,193,0.13)",
            "rgba(174,181,193,0)",
          ]}
          locations={[0, 0.38, 1]}
          start={{ x: 1, y: 0 }}
          end={{ x: 0.15, y: 0.95 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={["rgba(174,181,193,0)", "rgba(174,181,193,0.08)"]}
          locations={[0.35, 1]}
          start={{ x: 0.5, y: 0.3 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }
  if (!isGlass) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={["#FCF7ED", "#F1E8D8", "#EDE1CF"]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[
          "rgba(255,205,140,0.70)",
          "rgba(255,205,140,0)",
          "rgba(255,205,140,0)",
        ]}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.92, y: 0.92 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[
          "rgba(160,210,205,0)",
          "rgba(160,210,205,0.52)",
          "rgba(160,210,205,0)",
        ]}
        locations={[0, 0.38, 1]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.15, y: 0.95 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["rgba(230,170,160,0)", "rgba(230,170,160,0.46)"]}
        locations={[0.35, 1]}
        start={{ x: 0.5, y: 0.3 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

export default GlassGradientBackdrop;

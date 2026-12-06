import { useTheme } from "@/context/theme-context";
import { Palette } from "@/theme/design-tokens";

export const useAppTheme = () => {
  const { theme, resolvedTheme, reduceTransparency } = useTheme();

  const colors =
    resolvedTheme === "dark"
      ? Palette.dark
      : resolvedTheme === "glass"
        ? Palette.glass
        : Palette.light;

  return {
    colors,
    theme,
    resolvedTheme,
    reduceTransparency,
    isDark: resolvedTheme === "dark",
    isLight: resolvedTheme === "light",
    isGlass: resolvedTheme === "glass",
  };
};

export default useAppTheme;

import { useTheme } from "@/context/theme-context";
import { Palette } from "@/theme/design-tokens";

export const useAppTheme = () => {
  const { theme, resolvedTheme, reduceTransparency } = useTheme();

  const colors = resolvedTheme === "dark" ? Palette.dark : Palette.light;

  return {
    colors,
    theme,
    resolvedTheme,
    reduceTransparency,
    isDark: resolvedTheme === "dark",
    isLight: resolvedTheme === "light",
    /** The light theme is the Liquid Glass light surface treatment. */
    isGlass: resolvedTheme === "light",
  };
};

export default useAppTheme;

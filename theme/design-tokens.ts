// Design tokens for the app UI
/** Bold action labels (settings rows, Show/Hide, back chips, metadata). */
export const uiBold = { fontWeight: "700" } as const;

/** Manuscript rules under glass: warm gold hairlines, not white widget rims. */
export const glassRuleHairline = "rgba(122,87,16,0.18)";
export const glassRuleStrong = "rgba(122,87,16,0.32)";

export const Palette = {
  light: {
    // Light theme - warm cream/beige colors
    background: "#FFF8E7",
    surface: "#F5F2EA",
    surfaceElevated: "#EFEEE8",
    /** Near-white dock/sheet surface (prototype --bg-raised). */
    raised: "#FFFFFF",
    /** Decorative gold: borders, ornaments, fills, rings. Never text. */
    brand: "#B8860B",
    /** Gold for text and meaning-bearing icons (5.07:1 on background). */
    brandText: "#8A6410",
    /** @deprecated Use `brand` for decoration and `brandText` for text. */
    primary: "#B8860B",
    primarySoft: "#DAA520",
    onPrimary: "#FFFFFF",
    text: "#2C2A26",
    textMuted: "#6B6B6B",
    outline: "#B8860B",
    cardBorder: "#B8860B",
    success: "#2E7D32",
    warning: "#B26A00",
    danger: "#C62828",
    /** Streak flame — live streak (5.08:1 on background, 4.63:1 elevated). */
    streakFlame: "#BE3F0C",
    /** Streak flame — about to expire tonight (5.14:1). */
    streakAtRisk: "#C0392B",
    /** Streak flame — streak reset, kept as a memory (5.08:1). */
    streakBroken: "#6F6A60",
    /** Lotus freeze mark (6.88:1). */
    streakFrozen: "#1E5A8A",
  },
  /**
   * Glass — Liquid Glass-inspired theme. Surfaces are intentionally
   * translucent; the GlassSurface component supplies the blur and the opaque
   * fallback when Reduce Transparency is on.
   */
  glass: {
    background: "#F3EDE0",
    surface: "rgba(255, 255, 255, 0.50)",
    surfaceElevated: "rgba(255, 255, 255, 0.68)",
    raised: "rgba(255, 255, 255, 0.64)",
    brand: "#B8860B",
    brandText: "#7A5710",
    primary: "#8A6410",
    primarySoft: "#D9B45A",
    onPrimary: "#FFFFFF",
    text: "#23211D",
    textMuted: "#575247",
    outline: "#B8860B",
    cardBorder: "rgba(122, 87, 16, 0.32)",
    success: "#256B2A",
    warning: "#9A5F00",
    danger: "#B3261E",
    streakFlame: "#B23A08",
    streakAtRisk: "#A93226",
    streakBroken: "#6F6A60",
    streakFrozen: "#1B547F",
  },
  dark: {
    // Dark theme - current dark gold theme
    background: "#0B0A09",
    surface: "#11100E",
    surfaceElevated: "#161512",
    /** Raised dock/sheet surface (prototype --bg-raised). */
    raised: "#1A1815",
    /** Decorative gold: borders, ornaments, fills, rings. Never text. */
    brand: "#E6B74A",
    /** Gold for text and meaning-bearing icons (10.58:1 on background). */
    brandText: "#E6B74A",
    /** @deprecated Use `brand` for decoration and `brandText` for text. */
    primary: "#E6B74A",
    primarySoft: "#F2D48A",
    onPrimary: "#1B1302",
    text: "#F5F2EA",
    textMuted: "#C9C3B2",
    outline: "#E6B74A",
    cardBorder: "#E6B74A",
    success: "#7AD19F",
    warning: "#F3BE6C",
    danger: "#F08A7E",
    /** Streak flame — live streak (8.74:1 on background). */
    streakFlame: "#FB923C",
    /** Streak flame — about to expire tonight (8.11:1). */
    streakAtRisk: "#F08A7E",
    /** Streak flame — streak reset, kept as a memory (7.65:1). */
    streakBroken: "#A8A094",
    /** Lotus freeze mark (9.09:1). */
    streakFrozen: "#7FB6DE",
  },
};

export const Spacing = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 32,
  section: 28,
};

export const Radius = {
  sm: 10,
  md: 16,
  lg: 22,
  full: 999,
};

export const Shadows = {
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 0,
  },
  floating: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 2,
  },
};

/**
 * The named type tokens: display/UI, Literata reading, and scripture.
 *
 * Tracking is a Latin-only tool and is never baked into a token: call sites
 * that render fixed English chrome opt in with `tracking()`, while localized
 * and scripture text stays untracked (BUG-026). Baking it into `display` made
 * the token unsafe the moment a screen localized its title.
 */
export const Type = {
  display: {
    fontFamily: "PlayfairDisplay_700Bold",
    fontSize: 40,
    lineHeight: 46,
  },
  title: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 26,
    lineHeight: 32,
  },
  heading: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 20,
    lineHeight: 26,
  },
  /** Latin sloka. Non-Latin content overrides `fontFamily` via `getScriptureFont`. */
  sloka: {
    fontFamily: "Literata_400Regular_Italic",
    fontSize: 22,
    lineHeight: 36,
  },
  /** English reading text: meaning, commentary, long-form prose. */
  reading: {
    fontFamily: "Literata_400Regular",
    fontSize: 16.5,
    lineHeight: 27,
  },
  readingSm: {
    fontFamily: "Literata_400Regular",
    fontSize: 14.5,
    lineHeight: 24,
  },
  body: {
    fontSize: 16,
    lineHeight: 26,
  },
  bodySm: {
    fontSize: 14,
    lineHeight: 21,
  },
  label: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "600",
  },
  caption: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
  },
} as const;

// Default export to fix the warning
export default {
  Palette,
  Spacing,
  Radius,
  Shadows,
  Type,
};

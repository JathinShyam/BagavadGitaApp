// Design tokens for the app UI
/** Bold action labels (settings rows, Show/Hide, back chips, metadata). */
export const uiBold = { fontWeight: "700" } as const;

/** Manuscript rules under glass: warm gold hairlines, not white widget rims. */
export const glassRuleHairline = "rgba(122,87,16,0.18)";
export const glassRuleStrong = "rgba(122,87,16,0.32)";

/** Modal and sheet scrims — one source so every overlay matches. */
export const Scrim = {
  default: "rgba(0,0,0,0.55)",
  strong: "rgba(0,0,0,0.72)",
} as const;

/** Translucent Liquid Glass materials (light theme and shared chrome). */
export const GlassTokens = {
  surface: "rgba(255,255,255,0.36)",
  surfaceSoft: "rgba(255,255,255,0.26)",
  surfaceStrong: "rgba(255,255,255,0.64)",
  raised: "rgba(255,255,255,0.88)",
  border: "rgba(255,255,255,0.78)",
  borderStrong: "rgba(255,255,255,0.90)",
  sheen: [
    "rgba(255,255,255,0.38)",
    "rgba(255,255,255,0.04)",
    "rgba(202,232,226,0.10)",
  ] as const,
} as const;

export const Palette = {
  /**
   * Light theme — the Liquid Glass look is the app's light theme. Surfaces
   * are intentionally translucent; GlassSurface supplies the blur and the
   * opaque fallback when Reduce Transparency is on.
   */
  light: {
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
    warning: "#8F5700",
    danger: "#B3261E",
    streakFlame: "#B23A08",
    streakAtRisk: "#A93226",
    streakBroken: "#6F6A60",
    streakFrozen: "#1B547F",
  },
  dark: {
    // Ultra-dark Liquid Glass adapted to the app: obsidian canvas, warm smoked
    // glass, gold/cream type and subtle silver rim lighting.
    background: "#08090B",
    surface: "rgba(24, 23, 21, 0.62)",
    surfaceElevated: "rgba(33, 31, 27, 0.68)",
    /** Raised smoked-glass dock/sheet surface. */
    raised: "rgba(27, 25, 22, 0.78)",
    /** Decorative gold: borders, ornaments, fills, rings. Never text. */
    brand: "#E6B74A",
    /** Gold for text and meaning-bearing icons. */
    brandText: "#E6B74A",
    /** @deprecated Use `brand` for decoration and `brandText` for text. */
    primary: "#E6B74A",
    primarySoft: "#F2D48A",
    onPrimary: "#1B1302",
    text: "#F5F2EA",
    textMuted: "#C9C3B2",
    outline: "#AEB5C1",
    cardBorder: "rgba(174, 181, 193, 0.26)",
    success: "#7AD19F",
    warning: "#F3BE6C",
    danger: "#F08A7E",
    /** Streak flame — live streak. */
    streakFlame: "#FB923C",
    /** Streak flame — about to expire tonight. */
    streakAtRisk: "#F08A7E",
    /** Streak flame — streak reset, kept as a memory. */
    streakBroken: "#A8A094",
    /** Lotus freeze mark. */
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
 * The named type tokens. All text uses Literata via AppText; Indic scripts
 * fall back to the platform system font. Weight/size/line-height carry
 * hierarchy.
 *
 * Tracking is a Latin-only tool and is never baked into a token: call sites
 * that render fixed English chrome opt in with `tracking()`, while localized
 * and scripture text stays untracked (BUG-026).
 */
export const Type = {
  display: {
    fontWeight: "700",
    fontSize: 40,
    lineHeight: 46,
  },
  title: {
    fontWeight: "600",
    fontSize: 26,
    lineHeight: 32,
  },
  heading: {
    fontWeight: "600",
    fontSize: 20,
    lineHeight: 26,
  },
  /** Scripture sloka: Literata, italic for English, platform fallback for Indic. */
  sloka: {
    fontWeight: "400",
    fontStyle: "italic",
    fontSize: 22,
    lineHeight: 36,
  },
  /** Reading text: meaning, commentary, long-form prose. */
  reading: {
    fontWeight: "400",
    fontSize: 16.5,
    lineHeight: 27,
  },
  readingSm: {
    fontWeight: "400",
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
  Scrim,
  GlassTokens,
};

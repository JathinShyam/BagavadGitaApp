import { fontFamilyFor } from "@/lib/app-font";
import { Type } from "@/theme/design-tokens";
import { verseScreenStyles } from "@/theme/screen-styles";

describe("type scale (BUG-026)", () => {
  it("exposes the named display, reading and UI tokens", () => {
    expect(Object.keys(Type).sort()).toEqual([
      "body",
      "bodySm",
      "caption",
      "display",
      "heading",
      "label",
      "reading",
      "readingSm",
      "sloka",
      "title",
    ]);
  });

  it("sets the sloka at 22/36", () => {
    expect(Type.sloka.fontSize).toBe(22);
    expect(Type.sloka.lineHeight).toBe(36);
  });

  it("uses Literata for Latin text with a serif fallback for Indic scripts", () => {
    expect(fontFamilyFor("400", false, false)).toBe("Literata_400Regular");
    expect(fontFamilyFor("600", false, false)).toBe("Literata_600SemiBold");
    expect(fontFamilyFor("700", false, false)).toBe("Literata_700Bold");
    expect(fontFamilyFor("400", true, false)).toBe("Literata_400Regular_Italic");
    expect(fontFamilyFor("700", false, true)).toBeUndefined();
    for (const style of Object.values(Type)) {
      expect(style).not.toHaveProperty("fontFamily");
    }
  });

  it("keeps tracking off every token", () => {
    for (const style of Object.values(Type)) {
      expect(style).not.toHaveProperty("letterSpacing");
    }
  });

  it.each([
    ["teluguSlokaText", verseScreenStyles.teluguSlokaText],
    ["meaningStyle", verseScreenStyles.meaningStyle],
    ["commentaryText", verseScreenStyles.commentaryText],
  ])("%s has no letter-spacing", (_name, style) => {
    expect(style).not.toHaveProperty("letterSpacing");
  });
});

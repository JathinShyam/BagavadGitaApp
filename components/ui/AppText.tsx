import React from "react";
import { StyleSheet } from "react-native";
import { Text as PaperText } from "react-native-paper";

import { fontFamilyFor, hasIndicScript } from "@/lib/app-font";

type TextProps = React.ComponentProps<typeof PaperText>;

function collectText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(collectText).join("");
  if (React.isValidElement(node)) {
    return collectText((node.props as { children?: React.ReactNode }).children);
  }
  return "";
}

/**
 * App-wide Text: every string renders in Literata (or the platform serif for
 * Indic scripts). Callers keep using normal Text styles; weight/italic pick
 * the matching font face automatically.
 */
export function Text({ style, children, ...rest }: TextProps) {
  const flatStyle = StyleSheet.flatten(style) ?? {};
  const explicitFont = flatStyle.fontFamily;
  const text = collectText(children);
  const indic = hasIndicScript(text);
  const fontFamily =
    explicitFont ??
    fontFamilyFor(flatStyle.fontWeight, flatStyle.fontStyle === "italic", indic);

  return (
    <PaperText
      {...rest}
      style={[fontFamily ? { fontFamily } : undefined, style]}
    >
      {children}
    </PaperText>
  );
}

export default Text;

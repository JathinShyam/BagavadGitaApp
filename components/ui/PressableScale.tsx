import { useState, type ReactNode } from "react";
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, { cubicBezier } from "react-native-reanimated";

import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Press } from "@/theme/motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Reanimated native CSS transitions accept its easing object, not a raw CSS
// cubic-bezier string (raw strings throw on native).
const PRESS_EASE = cubicBezier(0.23, 1, 0.32, 1);

// RN's core style typings predate Reanimated's easing objects.
const PRESS_STYLE = {
  transitionProperty: "transform",
  transitionDuration: `${Press.durationMs}ms`,
  transitionTimingFunction: PRESS_EASE,
} as unknown as ViewStyle;

type Props = Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Scale applied while pressed. Defaults to the app-wide 0.97. */
  pressedScale?: number;
};

/**
 * Subtle press feedback without a gesture or shared value: a 120ms CSS
 * transition on transform. Reduced Motion keeps semantics but drops scale.
 */
export function PressableScale({
  style,
  children,
  pressedScale = Press.scale,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: Props) {
  const [pressed, setPressed] = useState(false);
  const reducedMotion = useReducedMotion();
  const scale = pressed && !disabled && !reducedMotion ? pressedScale : 1;

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      pressRetentionOffset={16}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[PRESS_STYLE, style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

export default PressableScale;

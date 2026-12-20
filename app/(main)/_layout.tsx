import { Tabs } from "expo-router/js-tabs";

import { FloatingTabBar } from "@/components/navigation/FloatingTabBar";
import { useAppTheme } from "@/hooks/useAppTheme";

/**
 * Three-pillar navigation using the custom iOS 26-style Liquid Glass dock on
 * every platform (Home, Explore, Saved + detached search button).
 */
export default function MainTabLayout() {
  const { colors } = useAppTheme();
  return (
    <Tabs
      tabBar={() => <FloatingTabBar />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="saved" />
    </Tabs>
  );
}

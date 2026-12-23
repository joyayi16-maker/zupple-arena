import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GameIcon } from "@/components/game/GameUI";
import { GAME_TABS } from "@/lib/game/tabs";
import { useToastClearance } from "@/lib/toast-clearance";

/** Tab bar menempel di bawah, sama di HP dan web. */
export function GameTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  useToastClearance(62);
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: "#111a45", paddingBottom: bottom, paddingHorizontal: 6 }}>
      {state.routes.map((route, index) => {
        const tab = GAME_TABS.find((item) => item.name === route.name);
        if (!tab) return null;
        const focused = state.index === index;
        const color = focused ? "#ffd12e" : "#e5eeff";
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.title}
            onPress={() => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            }}
            style={{ flex: 1, height: 62, marginVertical: 3, borderRadius: 18, alignItems: "center", justifyContent: "center", gap: 2, backgroundColor: focused ? "rgba(255,190,30,0.25)" : "transparent" }}
          >
            <GameIcon name={tab.sf.selected} color={color} size={26} />
            <Text style={{ color, fontSize: 12, fontWeight: "800" }}>{tab.title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

import { Tabs } from "expo-router/js-tabs";

import { GAME_TABS } from "@/lib/game/tabs";

export default function GameTabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={() => null}>
      {GAME_TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
      ))}
    </Tabs>
  );
}
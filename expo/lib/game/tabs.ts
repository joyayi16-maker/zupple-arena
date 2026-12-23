export const GAME_TABS = [
  { name: "lobby", title: "Lobi", sf: { default: "house", selected: "house.fill" }, md: "home", selectedMd: "home" , web: "home" },
  { name: "missions", title: "Misi", sf: { default: "chart.bar", selected: "chart.bar.fill" }, md: "bar_chart", selectedMd: "bar_chart", web: "bar_chart" },
  { name: "customize", title: "Shop", sf: { default: "storefront", selected: "storefront.fill" }, md: "storefront", selectedMd: "storefront", web: "storefront" },
  { name: "stats", title: "Profil", sf: { default: "person", selected: "person.fill" }, md: "person", selectedMd: "person", web: "person" },
] as const;

export const GAME_TAB_ACCENT = "#ffd12e";
export const GAME_TAB_ACCENT_TINT = "#fff0b0";
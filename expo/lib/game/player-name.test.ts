import { expect, test } from "bun:test";

import { cleanPlayerName } from "./player-name";

test("accepts leaderboard names of 2 to 16 characters and tidies spaces", () => {
  expect(cleanPlayerName("  Dash   Jr ")).toBe("Dash Jr");
  expect(cleanPlayerName("A")).toBeNull();
  expect(cleanPlayerName("   ")).toBeNull();
  expect(cleanPlayerName("x".repeat(16))).toBe("x".repeat(16));
  expect(cleanPlayerName("x".repeat(17))).toBeNull();
});

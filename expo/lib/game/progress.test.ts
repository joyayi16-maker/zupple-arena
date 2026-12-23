import { describe, expect, test } from "bun:test";

import { DAILY_REWARD, levelReward } from "./config";
import { applyRun, buy, claimMission, choose, defaultSave, missionState, playerLevel } from "./progress";
import type { RunSummary } from "./sim";

const run = (overrides: Partial<RunSummary> = {}): RunSummary => ({
  mode: "endless",
  level: 1,
  score: 125,
  distance: 100,
  time: 12,
  coins: 5,
  stars: 2,
  jumps: 3,
  hits: 1,
  won: false,
  ...overrides,
});

describe("player progress", () => {
  test("pays the daily completion reward once per local day", () => {
    const first = applyRun(defaultSave, run({ mode: "daily", won: true }), "2026-12-22", 1);
    expect(first.bonus).toBe(DAILY_REWARD);
    expect(first.earned).toBe(DAILY_REWARD + 5);
    expect(first.save.stats.dailyWins).toBe(1);

    const replay = applyRun(first.save, run({ mode: "daily", won: true }), "2026-12-22", 2);
    expect(replay.bonus).toBe(0);
    expect(replay.earned).toBe(5);
    expect(replay.save.stats.dailyWins).toBe(1);

    const nextDay = applyRun(replay.save, run({ mode: "daily", won: true }), "2026-12-23", 3);
    expect(nextDay.bonus).toBe(DAILY_REWARD);
    expect(nextDay.save.stats.dailyWins).toBe(2);
  });

  test("unlocks the next level and awards its stated coin reward on a win", () => {
    const startingSave = { ...defaultSave, levelReached: 2 };
    const result = applyRun(startingSave, run({ mode: "level", level: 2, won: true }), "2026-12-22", 1);
    expect(result.save.levelReached).toBe(3);
    expect(result.bonus).toBe(levelReward(2));
    expect(result.save.stats.wins).toBe(1);
  });

  test("does not charge for a locked item until the player has enough coins", () => {
    expect(buy(defaultSave, "character", "mimi")).toBeNull();
    const funded = { ...defaultSave, coins: 300 };
    const purchased = buy(funded, "character", "mimi");

    expect(purchased?.coins).toBe(0);
    expect(purchased?.character).toBe("mimi");
    expect(purchased?.ownedCharacters).toContain("mimi");
  });

  test("prices every shop item in coins only", () => {
    const funded = { ...defaultSave, coins: 800 };
    const purchased = buy(funded, "skin", "mahkota");
    expect(purchased?.coins).toBe(0);
    expect(purchased?.skin).toBe("mahkota");
    expect("diamonds" in defaultSave).toBe(false);
  });

  test("allows equipping only owned items", () => {
    expect(choose(defaultSave, "arena", "jelly")).toBeNull();
    const owned = { ...defaultSave, ownedArenas: [...defaultSave.ownedArenas, "jelly"] };
    expect(choose(owned, "arena", "jelly")?.arena).toBe("jelly");
  });

  test("pays each completed mission once", () => {
    const readySave = { ...defaultSave, stats: { ...defaultSave.stats, runs: 10 } };
    const mission = { id: "runs10", title: "Main 10 kali", target: 10, reward: 50, value: (save: typeof readySave) => save.stats.runs };

    expect(missionState(readySave, mission)).toBe("ready");
    const claimed = claimMission(readySave, mission.id);
    expect(claimed?.coins).toBe(50);
    expect(claimMission(claimed ?? readySave, mission.id)).toBeNull();
  });

  test("bases the lobby level on every thousand metres", () => {
    expect(playerLevel(defaultSave)).toBe(1);
    expect(playerLevel({ ...defaultSave, stats: { ...defaultSave.stats, distance: 999 } })).toBe(1);
    expect(playerLevel({ ...defaultSave, stats: { ...defaultSave.stats, distance: 1000 } })).toBe(2);
  });
});

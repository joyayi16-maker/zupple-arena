import { describe, expect, test } from "bun:test";

import { createRun, dailySeed, dateKey, jump, moveLeft, moveRight, scoreOf, slide, step, swipeAction } from "./sim";

describe("runner simulation", () => {
  test("chooses the same daily track for every replay that day", () => {
    const today = dailySeed("2026-12-22");
    const replay = dailySeed("2026-12-22");
    const tomorrow = dailySeed("2026-12-23");

    expect(replay).toBe(today);
    expect(tomorrow).not.toBe(today);
  });

  test("gives each mode its correct start and finish rules", () => {
    expect(createRun({ mode: "endless", seed: 1 }).target).toBeNull();
    expect(createRun({ mode: "level", level: 2, seed: 1 }).target).toBe(260);
    expect(createRun({ mode: "daily", seed: 1 }).target).toBe(500);
  });

  test("keeps lane changes inside the track and only starts one jump at a time", () => {
    const run = createRun({ mode: "endless", seed: 3 });
    moveLeft(run);
    moveLeft(run);
    moveLeft(run);
    expect(run.lane).toBe(-1);

    moveRight(run);
    moveRight(run);
    moveRight(run);
    expect(run.lane).toBe(1);

    jump(run);
    jump(run);
    expect(run.jumps).toBe(1);
    expect(run.grounded).toBe(false);
    step(run, 0.12);
    expect(run.y).toBeGreaterThan(0);
  });

  test("maps deliberate horizontal swipes to lanes and upward swipes to jumps", () => {
    expect(swipeAction(-80, 10)).toBe("left");
    expect(swipeAction(80, 10)).toBe("right");
    expect(swipeAction(8, -80)).toBe("jump");
    expect(swipeAction(8, 80)).toBe("slide");
    expect(swipeAction(20, 10)).toBeNull();
  });

  test("uses different score bases for distance runs", () => {
    const endless = createRun({ mode: "endless", seed: 4 });
    endless.distance = 600.8;
    endless.coins = 3;
    endless.stars = 2;
    expect(scoreOf(endless)).toBe(730);
  });

  test("finishes a target run when its distance is reached", () => {
    const run = createRun({ mode: "level", seed: 7 });
    run.target = 0.1;
    step(run, 0.02);
    expect(run.status).toBe("won");
    expect(run.events).toContain("win");
  });

  test("runs repeatably from the same random seed", () => {
    const first = createRun({ mode: "endless", seed: 45 });
    const second = createRun({ mode: "endless", seed: 45 });
    for (let index = 0; index < 70; index++) {
      step(first, 0.1);
      step(second, 0.1);
    }

    expect(first.distance).toBe(second.distance);
    expect(first.entities).toEqual(second.entities);
  });

  test("lets a sliding runner pass under a gate, and nobody else", () => {
    const attempt = (slides: boolean) => {
      const run = createRun({ mode: "endless", seed: 1 });
      run.nextRow = 1000;
      run.entities = [{ id: 1, kind: "gate", lane: 0, z: 3, y: 0, phase: 0, gone: false }];
      if (slides) slide(run);
      for (let i = 0; i < 6; i++) step(run, 0.1);
      return run.status;
    };
    expect(attempt(true)).toBe("running");
    expect(attempt(false)).toBe("lost");
  });

  test("formats calendar days with local date parts", () => {
    expect(dateKey(new Date(2026, 11, 22))).toBe("2026-12-22");
  });
});

import { describe, expect, it } from "vitest";
import { estimateStart } from "./estimate";
import { counterpart, switchTemplate } from "./switch";
import { build } from "../test/fixtures";

describe("switching equipment", () => {
  const data = build([]);

  it("goes back and forth between EGYM, machines and free weights", () => {
    expect(counterpart(data, "egym_chest_press", "machines")).toBe("machine_chest_press");
    expect(counterpart(data, "machine_chest_press", "egym")).toBe("egym_chest_press");
    expect(counterpart(data, "egym_chest_press", "free")).toBe("bench_press");
    expect(counterpart(data, "bench_press", "egym")).toBe("egym_chest_press");
    expect(counterpart(data, "bench_press", "machines")).toBe("machine_chest_press");
    // Already that kind: nothing to do.
    expect(counterpart(data, "bench_press", "free")).toBeNull();
  });

  it("keeps an exercise without a counterpart, but never leaves one on EGYM by accident", () => {
    expect(counterpart(data, "leg_extension", "free")).toBeNull();
    expect(counterpart(data, "egym_leg_extension", "free")).toBe("leg_extension");
  });

  it("prefers what you already do", () => {
    const used = build([
      { daysAgo: 3, exercises: { db_bench_press: [[20, 10]] } },
      { daysAgo: 6, exercises: { db_bench_press: [[20, 10]] } },
    ]);
    expect(counterpart(used, "machine_chest_press", "free")).toBe("db_bench_press");
  });

  it("switches a template, keeping sets and reps", () => {
    const items = switchTemplate(
      data,
      [
        { exerciseKey: "egym_biceps", sets: [{ weight: 18, reps: 9, duration: null, distance: null }] },
        { exerciseKey: "lateral_raise", sets: [{ weight: 8, reps: 10, duration: null, distance: null }] },
      ],
      "machines",
    );
    expect(items.map((i) => i.exerciseKey)).toEqual(["biceps_machine", "cable_lateral_raise"]);
    expect(items[0]!.sets[0]).toMatchObject({ weight: null, reps: 9 });
  });

  it("starts free weights lighter than the machine, dumbbells per hand", () => {
    const history = build([
      {
        daysAgo: 3,
        exercises: {
          egym_chest_press: [
            [42, 9],
            [42, 9],
            [42, 9],
          ],
        },
      },
    ]);
    // Machine to machine: same strength (≈ 55 kg 1RM → 13 reps ≈ 35 kg).
    expect(estimateStart(history, "machine_chest_press", 13)!.sets[0]!.weight).toBe(35);
    // To free weights: converted and 15 % lighter.
    expect(estimateStart(history, "bench_press", 13)!.sets[0]!.weight).toBe(30);
    expect(estimateStart(history, "db_bench_press", 13)!.sets[0]!.weight).toBe(12);
  });
});

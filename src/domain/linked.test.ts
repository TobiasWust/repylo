import { describe, expect, it } from "vitest";
import { builtinExercises, egymReplacement } from "./exercises";
import { linkedProgress, relatedExercises } from "./linked";
import { withoutEgym } from "../ui/workoutOps";
import { e1rm } from "./stats";
import { estimateStart } from "./estimate";
import { build } from "../test/fixtures";

describe("linked progress", () => {
  it("links the EGYM and the gym's own biceps machine", () => {
    const data = build([]);
    expect(relatedExercises(data, "egym_biceps")).toContain("biceps_machine");
    expect(relatedExercises(data, "biceps_machine")).toContain("egym_biceps");
    // Different movement or main muscle: not a replacement.
    expect(relatedExercises(data, "egym_biceps")).not.toContain("triceps_pushdown");
    expect(relatedExercises(data, "egym_biceps")).not.toContain("hammer_curl");
  });

  it("continues the chain in percent when switching machines", () => {
    const data = build([
      { daysAgo: 9, exercises: { egym_biceps: [[10, 10]] } },
      { daysAgo: 6, exercises: { egym_biceps: [[11, 10]] } },
      // New machine, heavier numbers: it picks up at the chain's +10 %.
      { daysAgo: 3, exercises: { biceps_machine: [[30, 10]] } },
      { daysAgo: 0, exercises: { biceps_machine: [[33, 10]] } },
    ]);
    const chain = linkedProgress(data, ["egym_biceps", "biceps_machine"]);
    expect(chain.map((p) => p.exerciseKey)).toEqual(["egym_biceps", "egym_biceps", "biceps_machine", "biceps_machine"]);
    expect(chain.map((p) => Math.round(p.change))).toEqual([0, 10, 10, 21]);
    expect(e1rm(33, 10) / e1rm(30, 10)).toBeCloseTo(1.1);
  });
});

describe("moving off EGYM", () => {
  const data = build([]);

  it("has a linked gym replacement for every EGYM machine", () => {
    for (const e of builtinExercises.filter((x) => x.equipment === "egym")) {
      const to = egymReplacement[e.key];
      expect(to, e.key).toBeDefined();
      expect(data.exercises.get(to!)?.equipment, e.key).not.toBe("egym");
      expect(relatedExercises(data, e.key), e.key).toContain(to);
    }
  });

  it("copies a template without EGYM, keeping sets and reps", () => {
    const items = withoutEgym([
      { exerciseKey: "egym_biceps", sets: [{ weight: 18, reps: 9, duration: null, distance: null }] },
      { exerciseKey: "lateral_raise", sets: [{ weight: 8, reps: 10, duration: null, distance: null }] },
    ]);
    expect(items.map((i) => i.exerciseKey)).toEqual(["biceps_machine", "lateral_raise"]);
    expect(items[0]!.sets[0]).toMatchObject({ weight: null, reps: 9 });
    expect(items[1]!.sets[0]!.weight).toBe(8);
  });

  it("starts the gym machine at the same strength as its EGYM machine, a bit lighter", () => {
    const data = build([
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
    // 42 kg × 9 ≈ 55 kg 1RM → 13 reps with a 10 % margin ≈ 35 kg (5 kg steps).
    const estimate = estimateStart(data, "machine_chest_press", 13)!;
    expect(estimate.basedOn).toEqual(["egym_chest_press"]);
    expect(estimate.sets[0]).toMatchObject({ weight: 35, reps: 13 });
  });
});

import { describe, expect, it } from "vitest";
import { linkedProgress, relatedExercises } from "./linked";
import { e1rm } from "./stats";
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

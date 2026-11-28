import { describe, expect, it } from "vitest";
import { linkedProgress } from "./linked";
import { sideFactors } from "./sides";
import { exerciseSessions } from "./stats";
import { build, type WorkoutSpec } from "../test/fixtures";

/** One session every 4 days, oldest first, each `weight × 10`. */
const history = (key: string, weights: number[]): WorkoutSpec[] =>
  weights.map((w, i) => ({ daysAgo: (weights.length - i) * 4, exercises: { [key]: [[w, 10]] } }));
const factors = (key: string, weights: number[]) => sideFactors(key, exerciseSessions(build(history(key, weights)), key));

describe("one side or both", () => {
  it("spots a one-legged session at about half the usual weight", () => {
    expect(factors("leg_extension", [50, 52, 26, 54, 55])).toEqual([1, 1, 2, 1, 1]);
  });

  it("doesn't mistake normal progress for a switch", () => {
    expect(factors("triceps_machine", [30, 35, 40, 46, 52, 58])).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("works the other way round: mostly one-sided, once both", () => {
    expect(factors("leg_curl_seated", [25, 26, 52, 27, 28])).toEqual([2, 2, 1, 2, 2]);
  });

  it("leaves exercises alone that are logged per side anyway", () => {
    expect(factors("db_curl", [12, 12, 6, 12, 12])).toEqual([1, 1, 1, 1, 1]);
  });

  it("keeps a one-legged day out of the linked chart", () => {
    const data = build(history("leg_extension", [50, 50, 25, 50]));
    expect(linkedProgress(data, ["leg_extension"]).map((p) => Math.round(p.change))).toEqual([0, 0, 0, 0]);
  });
});

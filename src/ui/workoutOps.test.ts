import { describe, expect, it } from "vitest";
import { initialSets, switchedSets } from "./workoutOps";
import { type Rows } from "../domain/model";
import { type WorkoutSpec, build } from "../test/fixtures";

describe("prefill", () => {
  const history: WorkoutSpec[] = [
    {
      daysAgo: 3,
      exercises: {
        bench_press: [
          [60, 12],
          [60, 12],
          [60, 12],
        ],
      },
    },
  ];
  const settings = (prefill: string) => [
    { goal: "hypertrophy", unit: "kg", language: "de", restSeconds: 90, barWeight: 20, weeklyGoal: 3, standards: null, prefill },
  ];

  it("uses last time's values by default", () => {
    expect(initialSets(build(history), "bench_press")[0]).toMatchObject({ weight: 60, reps: 12 });
  });

  it("uses the progression target when chosen", () => {
    const data = build(history, { settings: settings("target") as unknown as Rows["settings"] });
    expect(initialSets(data, "bench_press")[0]).toMatchObject({ weight: 65, reps: 8 });
  });
});

describe("switching equipment in a workout", () => {
  const planned = [10, 9].map((reps) => ({ weight: 55, reps, duration: null, distance: null }));

  it("keeps the planned sets and reps for an exercise never done before", () => {
    expect(switchedSets(build([]), "band_fly", planned)).toMatchObject([
      { weight: null, reps: 10 },
      { weight: null, reps: 9 },
    ]);
  });

  it("otherwise starts from last time", () => {
    const data = build([{ daysAgo: 3, exercises: { band_fly: [[null, 14]] } }]);
    expect(switchedSets(data, "band_fly", planned)).toMatchObject([{ weight: null, reps: 14 }]);
  });
});

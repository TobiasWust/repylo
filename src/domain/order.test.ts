import { describe, expect, it } from "vitest";
import { optimizedOrder } from "./order";
import { build } from "../test/fixtures";

const keysOf = (data: ReturnType<typeof build>, ids: string[]) => {
  const all = data.workouts[0]!.exercises;
  return ids.map((id) => all.find((e) => e.id === id)!.exerciseKey);
};

describe("optimized order", () => {
  it("puts big lifts first, small muscles and core later, cardio last", () => {
    const data = build([
      {
        daysAgo: 0,
        exercises: {
          treadmill: [[null, 1]],
          ab_machine: [[40, 12]],
          db_curl: [[12, 10]],
          leg_extension: [[40, 12]],
          squat: [[80, 8]],
          bench_press: [[60, 8]],
        },
      },
    ]);
    const workout = {
      ...data.workouts[0]!,
      exercises: data.workouts[0]!.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: false })) })),
    };
    const ids = optimizedOrder(data, workout.exercises)!;
    // Squat stays before bench: the user's own order within a tier.
    expect(keysOf(data, ids)).toEqual(["squat", "bench_press", "leg_extension", "db_curl", "ab_machine", "treadmill"]);
  });

  it("leaves started exercises in place and reports no change when already fine", () => {
    const data = build([{ daysAgo: 0, exercises: { db_curl: [[12, 10]], squat: [[80, 8]], lateral_raise: [[8, 12]] } }]);
    // The fixture marks sets as done: curls are started and stay first.
    const started = data.workouts[0]!.exercises.map((e) =>
      e.exerciseKey === "db_curl" ? e : { ...e, sets: e.sets.map((s) => ({ ...s, done: false })) },
    );
    expect(optimizedOrder(data, started)).toBeNull();
  });
});

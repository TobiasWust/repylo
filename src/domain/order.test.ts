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

describe("optimized order after manual changes", () => {
  it("restores the same order whatever the user dragged", () => {
    const data = build([
      { daysAgo: 0, exercises: { bench_press: [[60, 8]], lat_pulldown: [[50, 10]], squat: [[80, 8]], db_curl: [[12, 10]] } },
    ]);
    const fresh = data.workouts[0]!.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: false })) }));
    const ids = optimizedOrder(data, fresh)!;
    expect(keysOf(data, ids)).toEqual(["squat", "bench_press", "lat_pulldown", "db_curl"]);
    // Bench dragged above squat (same tier): optimizing puts squat first again.
    const byId = new Map(fresh.map((e) => [e.id, e]));
    const dragged = [ids[1]!, ids[0]!, ids[2]!, ids[3]!].map((id) => byId.get(id)!);
    expect(keysOf(data, optimizedOrder(data, dragged)!)).toEqual(["squat", "bench_press", "lat_pulldown", "db_curl"]);
  });
});

describe("optimized order alternates body regions", () => {
  it("doesn't put two exercises for the same muscle back to back", () => {
    const data = build([
      {
        daysAgo: 0,
        exercises: { bench_press: [[60, 8]], incline_bench_press: [[50, 8]], lat_pulldown: [[50, 10]], cable_row: [[45, 10]] },
      },
    ]);
    const fresh = data.workouts[0]!.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: false })) }));
    expect(keysOf(data, optimizedOrder(data, fresh)!)).toEqual(["bench_press", "lat_pulldown", "incline_bench_press", "cable_row"]);
  });

  it("alternates regions, not just muscles: legs, chest, legs, back", () => {
    const data = build([
      {
        daysAgo: 0,
        exercises: { leg_press: [[120, 10]], hip_thrust: [[80, 10]], machine_chest_press: [[50, 10]], lat_pulldown: [[50, 10]] },
      },
    ]);
    const fresh = data.workouts[0]!.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: false })) }));
    expect(keysOf(data, optimizedOrder(data, fresh)!)).toEqual(["leg_press", "machine_chest_press", "hip_thrust", "lat_pulldown"]);
  });

  it("keeps same-muscle exercises together when nothing else is left", () => {
    const data = build([{ daysAgo: 0, exercises: { cable_fly: [[15, 12]], bench_press: [[60, 8]], incline_bench_press: [[50, 8]] } }]);
    const fresh = data.workouts[0]!.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: false })) }));
    expect(keysOf(data, optimizedOrder(data, fresh)!)).toEqual(["bench_press", "incline_bench_press", "cable_fly"]);
  });
});

import { describe, expect, it } from "vitest";
import { enoughAlready } from "./sessionVolume";
import { build, type SetSpec } from "../test/fixtures";

const sets = (n: number, w: number, r: number): SetSpec[] => Array.from({ length: n }, () => [w, r]);

describe("enough for one muscle today", () => {
  const data = build([
    {
      daysAgo: 0,
      exercises: {
        bench_press: sets(5, 60, 8),
        incline_bench_press: sets(3, 50, 8),
        lateral_raise: sets(3, 8, 12),
        cable_fly: sets(3, 15, 12),
      },
    },
  ]);
  const workout = data.workouts[0]!;
  const id = (key: string) => workout.exercises.find((e) => e.exerciseKey === key)!.id;

  it("speaks up once the main muscle had 8+ sets above this exercise", () => {
    const load = enoughAlready(
      data,
      workout,
      id("cable_fly"),
      workout.exercises.map((e) => e.id),
    )!;
    expect(load).toMatchObject({ muscle: "chest", sets: 8, from: ["bench_press", "incline_bench_press"] });
  });

  it("depends on what comes before", () => {
    const flyFirst = [id("cable_fly"), id("bench_press"), id("incline_bench_press"), id("lateral_raise")];
    expect(enoughAlready(data, workout, id("cable_fly"), flyFirst)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { builtinExercises } from "./exercises";
import { estimateStart } from "./estimate";
import { counterpart, needsSwap, planSwaps, switchTemplate } from "./switch";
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

  it("moves a workout to bands without doubling an exercise, and leaves bodyweight work alone", () => {
    const keys = [
      "bench_press",
      "db_bench_press",
      "face_pull",
      "reverse_fly",
      "egym_leg_press",
      "push_up",
      "pull_up",
      "pec_deck",
      "leg_press_calf_raise",
    ];
    expect(planSwaps(data, keys, "bands")).toEqual([
      "band_chest_press",
      null,
      "band_face_pull",
      "band_pull_apart",
      "band_squat",
      null,
      "band_lat_pulldown",
      "band_fly",
      "band_calf_raise",
    ]);
    // Already in the workout: not added a second time.
    expect(planSwaps(data, ["cable_row"], "bands", ["band_row"])).toEqual([null]);
  });

  it("takes the closest band movement, but never sends EGYM to a machine instead", () => {
    expect(counterpart(data, "preacher_curl", "bands")).toBe("band_curl");
    expect(counterpart(data, "calf_raise_seated", "bands")).toBe("band_calf_raise");
    expect(counterpart(data, "egym_butterfly", "bands")).toBe("band_fly");
    expect(counterpart(data, "egym_adductor", "bands")).toBe("band_hip_adduction");
  });

  it("goes back from bands to loaded exercises", () => {
    expect(counterpart(data, "band_chest_press", "free")).toBe("bench_press");
    expect(counterpart(data, "band_fly", "machines")).toBe("pec_deck");
    expect(counterpart(data, "band_row", "machines")).toBe("cable_row");
    expect(counterpart(data, "band_row", "egym")).toBe("egym_seated_row");
    // Like the lat pulldown: not swapped for pull-ups.
    expect(counterpart(data, "band_lat_pulldown", "free")).toBeNull();
  });

  it("has a band version for a whole upper-body machine day", () => {
    const keys = [
      "walking",
      "incline_machine_press",
      "lateral_raise",
      "lat_pulldown",
      "preacher_curl",
      "pec_deck",
      "reverse_fly",
      "triceps_machine",
    ];
    expect(planSwaps(data, keys, "bands")).toEqual([
      null,
      "band_incline_press",
      "band_lateral_raise",
      "band_lat_pulldown",
      "band_curl",
      "band_fly",
      "band_pull_apart",
      "band_triceps_pushdown",
    ]);
  });

  it("only leaves grip work, carries and get-ups without a band version", () => {
    const left = builtinExercises.filter((e) => needsSwap(e, "bands") && !counterpart(data, e.key, "bands")).map((e) => e.key);
    expect(left).toEqual(["reverse_curl", "wrist_curl", "turkish_get_up", "farmers_walk"]);
  });

  it("moves a day to bodyweight, from machines or from a torn band, without needing a bar", () => {
    const bodyweight = ["decline_push_up", "pike_push_up", "prone_pulldown", "towel_curl", "wide_push_up", "snow_angel", "diamond_push_up"];
    const machines = [
      "incline_machine_press",
      "lateral_raise",
      "lat_pulldown",
      "preacher_curl",
      "pec_deck",
      "reverse_fly",
      "triceps_machine",
    ];
    expect(planSwaps(data, machines, "bodyweight")).toEqual(bodyweight);
    const bands = planSwaps(data, machines, "bands") as string[];
    expect(planSwaps(data, bands, "bodyweight")).toEqual(bodyweight);
    expect(planSwaps(data, ["push_up", "plank", "walking"], "bodyweight")).toEqual([null, null, null]);
    expect(counterpart(data, "pull_up", "bodyweight")).toBe("prone_pulldown");
  });

  it("only leaves grip work, carries and get-ups without a bodyweight version", () => {
    const left = builtinExercises.filter((e) => needsSwap(e, "bodyweight") && !counterpart(data, e.key, "bodyweight")).map((e) => e.key);
    expect(left).toEqual(["reverse_curl", "wrist_curl", "turkish_get_up", "farmers_walk"]);
  });
});

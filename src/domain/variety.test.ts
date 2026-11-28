import { describe, expect, it } from "vitest";
import { varietyHint } from "./variety";
import { build, type WorkoutSpec } from "../test/fixtures";

/** One workout every 6 days, oldest first, each with the given exercises. */
const every6Days = (count: number, exercises: WorkoutSpec["exercises"]): WorkoutSpec[] =>
  Array.from({ length: count }, (_, i) => ({ daysAgo: (count - i) * 6, exercises }));

describe("variety hint", () => {
  it("suggests another movement after weeks of only one", () => {
    const data = build(every6Days(9, { machine_chest_press: [[50, 10]] }));
    const hint = varietyHint(data, "machine_chest_press")!;
    expect(hint.sessions).toBe(9);
    expect(hint.weeks).toBeGreaterThanOrEqual(6);
    // A machine for a machine, a press for a press: the incline machine.
    expect(hint.suggestion).toBe("incline_machine_press");
    expect(hint.movement).toBe("inclinePress");
  });

  it("stays quiet when the muscle already gets variety", () => {
    const specs = every6Days(9, { machine_chest_press: [[50, 10]] });
    specs[4] = { ...specs[4]!, exercises: { machine_chest_press: [[50, 10]], pec_deck: [[40, 12]] } };
    expect(varietyHint(build(specs), "machine_chest_press")).toBeNull();
  });

  it("stays quiet before 8 sessions over 6 weeks", () => {
    expect(varietyHint(build(every6Days(6, { machine_chest_press: [[50, 10]] })), "machine_chest_press")).toBeNull();
  });
});

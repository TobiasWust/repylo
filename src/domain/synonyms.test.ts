import { describe, expect, it } from "vitest";
import { builtinExercises, type Exercise } from "./exercises";
import { matchExercise, notTheSame, synonyms } from "./synonyms";

const ex = (key: string) => builtinExercises.find((e) => e.key === key) as Exercise;

describe("exercise names", () => {
  it("finds exercises by other names, ignoring hyphens and spaces", () => {
    expect(matchExercise(ex("lat_pulldown"), "Latziehen")).toBe("Latziehen");
    expect(matchExercise(ex("lat_pulldown"), "latzug")).toBe(true);
    expect(matchExercise(ex("pec_deck"), "pec deck")).toBe(true);
    expect(matchExercise(ex("incline_machine_press"), "schrägbank maschine")).toBeTruthy();
    expect(matchExercise(ex("machine_chest_press"), "schrägbank")).toBe(false);
    // Latzug and Ruderzug are different exercises.
    expect(matchExercise(ex("machine_row"), "Ruderzug")).toBe("Ruderzug");
    expect(matchExercise(ex("lat_pulldown"), "Ruderzug")).toBe(false);
    expect(matchExercise(ex("rowing_machine"), "Concept2")).toBe("Concept2");
  });

  it("only lists synonyms and notes for exercises that exist", () => {
    const keys = new Set(builtinExercises.map((e) => e.key));
    for (const key of [...Object.keys(synonyms), ...Object.keys(notTheSame)]) expect(keys.has(key), key).toBe(true);
  });
});

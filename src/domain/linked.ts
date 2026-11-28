/**
 * Progress across exercises that replace each other – the same movement on
 * a different machine (EGYM vs. a gym's own biceps machine, barbell vs.
 * dumbbell bench press, …).
 *
 * Weights aren't comparable between machines (lever arms and cams differ),
 * so the chain is in percent: the first exercise starts at 0 %, and an
 * exercise joining later picks up where the chain stands at that point.
 * Within one exercise, the change follows its est. 1RM.
 */
import { getExercise, type Data } from "./model";
import { movementOf } from "./movement";
import { comparableE1rms } from "./sides";
import { exerciseSessions } from "./stats";

/** Exercises with the same movement and main muscle (not including `key` itself). */
export const relatedExercises = (data: Data, key: string): string[] => {
  const movement = movementOf(key);
  const exercise = getExercise(data, key);
  if (!movement || exercise.metric !== "weight") return [];
  return [...data.exercises.values()]
    .filter((e) => e.key !== key && e.metric === "weight" && movementOf(e.key) === movement && e.primary[0] === exercise.primary[0])
    .map((e) => e.key);
};

export interface LinkedPoint {
  readonly date: string;
  readonly exerciseKey: string;
  /** Change since the chain's first session, in %. */
  readonly change: number;
}

export const linkedProgress = (data: Data, keys: readonly string[]): LinkedPoint[] => {
  const sessions = keys
    .flatMap((key) => {
      // One-sided sessions count as both sides, so a single-leg day isn't a 50 % drop.
      const sessions = exerciseSessions(data, key);
      const e1rms = comparableE1rms(key, sessions);
      return sessions.map((s, i) => ({ key, date: s.date, e1rm: e1rms[i]! }));
    })
    .filter((s) => s.e1rm > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  let level = 100;
  const base = new Map<string, { e1rm: number; level: number }>();
  return sessions.map((s) => {
    if (!base.has(s.key)) base.set(s.key, { e1rm: s.e1rm, level });
    const b = base.get(s.key)!;
    level = (b.level * s.e1rm) / b.e1rm;
    return { date: s.date, exerciseKey: s.key, change: level - 100 };
  });
};

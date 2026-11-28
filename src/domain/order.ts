/**
 * A sensible order for a workout's exercises: multi-joint lifts first, then
 * isolation for big muscles, then small muscles, core, and cardio last.
 * Exercises done first get the most out of a session (Simão et al. 2012;
 * Nunes et al. 2021), and the big lifts suffer most from fatigue.
 *
 * Only exercises without a done set move; within a tier the user's own order
 * stays, so a deliberate choice (e.g. squats before bench) is kept.
 */
import { getExercise, type Data, type WorkoutExercise } from "./model";
import { compoundMovements, movementOf, type Movement } from "./movement";

const bigIsolation: ReadonlySet<Movement> = new Set(["fly", "pullover", "kneeExtension", "kneeFlexion", "kickback"]);
const core: ReadonlySet<Movement> = new Set(["crunch", "legRaise", "stability", "rotation", "backExtension", "carry"]);

export const orderTier = (data: Data, key: string): number => {
  const exercise = getExercise(data, key);
  if (exercise.pattern === "cardio") return 4;
  const movement = movementOf(key);
  if (!movement) return exercise.pattern === "core" ? 3 : 1;
  if (compoundMovements.has(movement)) return 0;
  if (bigIsolation.has(movement)) return 1;
  if (core.has(movement)) return 3;
  return 2;
};

/** The workout's exercise ids in optimized order, or null when nothing would change. */
export const optimizedOrder = (data: Data, exercises: readonly WorkoutExercise[]): string[] | null => {
  const movable = (e: WorkoutExercise) => !e.sets.some((s) => s.done);
  const sorted = exercises
    .filter(movable)
    .map((e, i) => ({ e, i, tier: orderTier(data, e.exerciseKey) }))
    .sort((a, b) => a.tier - b.tier || a.i - b.i)
    .map((x) => x.e);
  // Moved exercises fill the slots of moved exercises; started ones keep theirs.
  const ids = exercises.map((e) => (movable(e) ? sorted.shift()!.id : e.id));
  return ids.every((id, i) => id === exercises[i]!.id) ? null : ids;
};

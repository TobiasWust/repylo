/**
 * "That muscle already got enough today": how many sets a muscle has had
 * from the exercises above this one in the same workout. Each extra set in a
 * session adds less (Pelland et al. 2024), and the same weekly volume split
 * over more days works at least as well (Schoenfeld et al. 2019) – so past a
 * point, another exercise for that muscle can wait for another day.
 */
import type { Muscle } from "./exercises";
import { getExercise, type Data, type Workout } from "./model";
import { hasValue } from "./stats";

/** Sets for one muscle in a session after which another exercise adds little. Conservative on purpose. */
export const enoughSetsPerSession = 8;

export interface SessionLoad {
  readonly muscle: Muscle;
  /** Sets already in this workout for that muscle (secondary counts half). */
  readonly sets: number;
  /** Exercises above this one that hit the muscle as their main one. */
  readonly from: readonly string[];
}

/** For the exercise `entryId` in `workout`, in the order shown: its main muscle's sets so far, if that's plenty. */
export const enoughAlready = (data: Data, workout: Workout, entryId: string, order: readonly string[]): SessionLoad | null => {
  const entry = workout.exercises.find((e) => e.id === entryId);
  const muscle = entry && getExercise(data, entry.exerciseKey).primary[0];
  if (!entry || !muscle) return null;
  let sets = 0;
  const from: string[] = [];
  for (const id of order) {
    if (id === entryId) break;
    const e = workout.exercises.find((x) => x.id === id);
    if (!e) continue;
    const ex = getExercise(data, e.exerciseKey);
    const count = e.sets.filter(hasValue).length;
    if (ex.primary.includes(muscle)) {
      sets += count;
      if (count > 0) from.push(e.exerciseKey);
    } else if (ex.secondary.includes(muscle)) sets += count * 0.5;
  }
  return sets >= enoughSetsPerSession ? { muscle, sets, from } : null;
};

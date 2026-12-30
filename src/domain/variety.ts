/**
 * "You've done this one for a long time – try that one": a nudge on an
 * exercise when a muscle has been trained with only this movement for weeks.
 *
 * Varied exercise selection grows a muscle more evenly (Fonseca et al. 2014;
 * Kassiano et al. 2022), but switching every session costs the practice
 * that makes you stronger at a lift; planned variation beats random
 * (Baz-Valle et al. 2019). So it only speaks up after a long stretch: 8+
 * sessions over 6+ weeks with nothing else for that muscle.
 */
import { addDays, daysBetween, today } from "./dates";
import { getExercise, type Data } from "./model";
import { compoundMovements, movementOf, variedMovements, type Movement } from "./movement";
import { usageCounts } from "./pick";
import { hasValue } from "./stats";
import { styleOf } from "./switch";

export const varietyMinSessions = 8;
export const varietyMinDays = 42;

export interface VarietyHint {
  /** Sessions in a row with only this movement for the muscle. */
  readonly sessions: number;
  readonly weeks: number;
  /** Exercise to try instead. */
  readonly suggestion: string;
  readonly movement: Movement;
}

/** What a different movement brings, for the hint's reason. */
export const movementBenefit: Partial<Record<Movement, { de: string; en: string }>> = {
  inclinePress: { de: "betont die obere Brust", en: "works the upper chest more" },
  flatPress: { de: "trifft die ganze Brust", en: "works the whole chest" },
  fly: { de: "Brust ohne Trizeps, stark gedehnt", en: "chest without triceps, in a deep stretch" },
  dip: { de: "betont die untere Brust", en: "works the lower chest more" },
  verticalPull: { de: "betont die Breite des Rückens", en: "works back width" },
  row: { de: "betont die Dicke des Rückens", en: "works back thickness" },
  pullover: { de: "Latissimus ohne Bizeps, stark gedehnt", en: "lats without biceps, in a deep stretch" },
  lateralRaise: { de: "trifft die seitliche Schulter", en: "works the side delts" },
  verticalPress: { de: "die ganze Schulter, schwerer belastbar", en: "the whole shoulder, heavier loads" },
  inclineCurl: { de: "dehnt den Bizeps stärker", en: "stretches the biceps more" },
  preacherCurl: { de: "betont den Bizeps im unteren Bereich", en: "works the biceps at the bottom" },
  curl: { de: "Bizeps über den ganzen Bewegungsweg", en: "biceps over the full range" },
  tricepsOverhead: { de: "dehnt den langen Trizepskopf", en: "stretches the long head" },
  tricepsPushdown: { de: "Trizeps ohne Schulter", en: "triceps without the shoulder" },
  squat: { de: "Beine und Gesäß zusammen, schwer belastbar", en: "legs and glutes together, heavy loads" },
  lunge: { de: "jedes Bein einzeln, mehr Gesäß", en: "one leg at a time, more glutes" },
  kneeExtension: { de: "Quadrizeps allein, auch den geraden Kopf", en: "quads alone, incl. the rectus femoris" },
  hinge: { de: "Beinbeuger über die Hüfte gedehnt", en: "hamstrings stretched over the hip" },
  kneeFlexion: { de: "Beinbeuger über das Knie", en: "hamstrings over the knee" },
  hipThrust: { de: "Gesäß in voller Streckung", en: "glutes at full extension" },
};

/**
 * The hint for `key`, or null. `before`: only count workouts before this one
 * (the workout being trained); otherwise up to today.
 */
export const varietyHint = (data: Data, key: string, beforeWorkoutId?: string): VarietyHint | null => {
  const exercise = getExercise(data, key);
  const movement = movementOf(key);
  const muscle = exercise.primary[0];
  if (!movement || !muscle || variedMovements.has(movement)) return null;

  const current = data.workouts.find((w) => w.id === beforeWorkoutId);
  const day = current?.date ?? today();
  // Walk back through earlier workouts while this muscle only got this movement.
  let sessions = 0;
  let oldest = day;
  for (const w of data.workouts) {
    if (w.id === beforeWorkoutId || w.date > day || w.date < addDays(day, -365)) continue;
    const forMuscle = w.exercises.filter((e) => e.sets.some(hasValue) && getExercise(data, e.exerciseKey).primary[0] === muscle);
    if (forMuscle.length === 0) continue;
    if (forMuscle.some((e) => movementOf(e.exerciseKey) !== movement)) break;
    sessions++;
    oldest = w.date;
  }
  const days = daysBetween(oldest, day);
  if (sessions < varietyMinSessions || days < varietyMinDays) return null;

  // Same muscle, another movement: same kind of equipment and a lift of the
  // same size first, then what the user knows, then the library's order.
  const usage = usageCounts(data);
  const style = styleOf(exercise);
  const compound = compoundMovements.has(movement);
  const score = (key2: string) => {
    const other = getExercise(data, key2);
    const m = movementOf(key2)!;
    return (styleOf(other) === style ? 4 : 0) + (compoundMovements.has(m) === compound ? 2 : 0) + (movementBenefit[m] ? 1 : 0);
  };
  const candidates = [...data.exercises.values()]
    .filter((e) => {
      const m = movementOf(e.key);
      return (
        e.primary[0] === muscle &&
        m !== null &&
        m !== movement &&
        !variedMovements.has(m) &&
        e.metric === exercise.metric &&
        e.equipment !== "egym" &&
        // Bands only for someone already using one here.
        (e.equipment !== "band" || exercise.equipment === "band")
      );
    })
    .sort((a, b) => score(b.key) - score(a.key) || (usage.get(b.key) ?? 0) - (usage.get(a.key) ?? 0));
  const suggestion = candidates[0];
  if (!suggestion) return null;
  return { sessions, weeks: Math.floor(days / 7), suggestion: suggestion.key, movement: movementOf(suggestion.key)! };
};

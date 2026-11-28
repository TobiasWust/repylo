/**
 * Switching between kinds of equipment – EGYM, regular machines, free
 * weights – in any direction. Each exercise is swapped for one with the same
 * movement and main muscle in the chosen kind; progress stays linked through
 * that shared movement (see linked.ts).
 */
import { builtinExercises, egymReplacement, type Exercise } from "./exercises";
import { getExercise, type Data, type TemplateItem } from "./model";
import { movementOf } from "./movement";
import { usageCounts } from "./pick";

export type Style = "egym" | "machines" | "free";
export const styles: readonly Style[] = ["egym", "machines", "free"];

export const styleOf = (e: Exercise): Style | null =>
  e.equipment === "egym"
    ? "egym"
    : e.equipment === "machine" || e.equipment === "cable"
      ? "machines"
      : e.equipment === "barbell" || e.equipment === "dumbbell" || e.equipment === "kettlebell" || e.equipment === "bodyweight"
        ? "free"
        : null;

const libraryRank = new Map(builtinExercises.map((e, i) => [e.key, i]));

/**
 * The exercise that replaces `key` in `style`, or null when it already is
 * that style or nothing comparable exists (it then stays as it is). Leaving
 * EGYM, a missing counterpart falls back to the other kind, so nothing stays
 * on EGYM by accident.
 */
export const counterpart = (data: Data, key: string, style: Style): string | null => {
  const exercise = getExercise(data, key);
  const from = styleOf(exercise);
  if (from === style) return null;
  // The hand-picked EGYM ↔ machine pairs come first, in both directions.
  if (style === "egym") {
    const back = Object.keys(egymReplacement).find((k) => egymReplacement[k] === key);
    if (back) return back;
  }
  const paired = egymReplacement[key];
  if (paired && styleOf(getExercise(data, paired)) === style) return paired;

  const movement = movementOf(key);
  if (!movement) return null;
  const usage = usageCounts(data);
  const candidates = (wanted: Style) =>
    [...data.exercises.values()]
      .filter(
        (e) =>
          e.key !== key &&
          styleOf(e) === wanted &&
          movementOf(e.key) === movement &&
          e.primary[0] === exercise.primary[0] &&
          e.metric !== "cardio" &&
          e.metric !== "time" &&
          // A loaded exercise isn't swapped for a bodyweight one (pull-ups,
          // Nordic curls): those depend on strength the weights don't show.
          (exercise.metric !== "weight" || e.metric === "weight"),
      )
      .sort(
        (a, b) => (usage.get(b.key) ?? 0) - (usage.get(a.key) ?? 0) || (libraryRank.get(a.key) ?? 999) - (libraryRank.get(b.key) ?? 999),
      );
  const direct = candidates(style)[0]?.key;
  if (direct) return direct;
  if (from !== "egym") return null;
  return paired ?? candidates(style === "free" ? "machines" : "free")[0]?.key ?? null;
};

/** Which exercises in a list would change for `style`. */
export const swapsFor = (data: Data, keys: readonly string[], style: Style): { from: string; to: string }[] =>
  keys.flatMap((from) => {
    const to = counterpart(data, from, style);
    return to ? [{ from, to }] : [];
  });

/** A template's items switched to `style`; swapped exercises get their weights estimated when started. */
export const switchTemplate = (data: Data, items: readonly TemplateItem[], style: Style): TemplateItem[] =>
  items.map((item) => {
    const to = counterpart(data, item.exerciseKey, style);
    return to ? { exerciseKey: to, sets: item.sets.map((s) => ({ ...s, weight: null })) } : item;
  });

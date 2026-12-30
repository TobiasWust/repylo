/**
 * Switching between kinds of equipment – EGYM, regular machines, free
 * weights, resistance bands – in any direction. Each exercise is swapped for one with the same
 * movement and main muscle in the chosen kind; progress stays linked through
 * that shared movement (see linked.ts), except on bands, which have no kilos.
 */
import { builtinExercises, egymReplacement, type Exercise } from "./exercises";
import { getExercise, type Data, type TemplateItem } from "./model";
import { movementOf, type Movement } from "./movement";
import { usageCounts } from "./pick";

export type Style = "egym" | "machines" | "free" | "bands";
export const styles: readonly Style[] = ["egym", "machines", "free", "bands"];

export const styleOf = (e: Exercise): Style | null =>
  e.equipment === "egym"
    ? "egym"
    : e.equipment === "machine" || e.equipment === "cable"
      ? "machines"
      : e.equipment === "barbell" || e.equipment === "dumbbell" || e.equipment === "kettlebell" || e.equipment === "bodyweight"
        ? "free"
        : e.equipment === "band"
          ? "bands"
          : null;

/** The closest band movement where there's no band version of the same one. */
const bandStandIn: Partial<Record<Movement, Movement>> = {
  inclinePress: "flatPress",
  dip: "flatPress",
  pullover: "verticalPull",
  inclineCurl: "curl",
  preacherCurl: "curl",
  hammerCurl: "curl",
  tricepsPress: "tricepsPushdown",
  lyingExtension: "tricepsOverhead",
  lunge: "squat",
  kneeExtension: "squat",
  kickback: "hipThrust",
  seatedCalfRaise: "calfRaise",
};

/** Bodyweight work goes with bands as it is, unless it needs a bar to hang from. */
const worksWithoutGym = (e: Exercise): boolean => {
  const movement = movementOf(e.key);
  return e.equipment === "bodyweight" && movement !== "verticalPull" && movement !== "row";
};

/** Still needs gym equipment on a day with only a band. */
export const needsGym = (e: Exercise): boolean => {
  const style = styleOf(e);
  return style !== null && style !== "bands" && !worksWithoutGym(e);
};

const libraryRank = new Map(builtinExercises.map((e, i) => [e.key, i]));

/**
 * The exercise that replaces `key` in `style`, or null when it already is
 * that style or nothing comparable exists (it then stays as it is). Leaving
 * EGYM, a missing counterpart falls back to the other kind, so nothing stays
 * on EGYM by accident. Bands skip the exercises in `taken`, since there are
 * only one or two per movement.
 */
export const counterpart = (data: Data, key: string, style: Style, taken: ReadonlySet<string> = new Set()): string | null => {
  const exercise = getExercise(data, key);
  const from = styleOf(exercise);
  if (from === style || (style === "bands" && !needsGym(exercise))) return null;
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
  // To and from bands, the listed variant is the closest match (pull-aparts for the reverse fly).
  const pairs = (e: Exercise) =>
    Number((style === "bands" && e.variants.includes(key)) || (from === "bands" && exercise.variants.includes(e.key)));
  const candidates = (wanted: Style, wantedMovement: Movement = movement) =>
    [...data.exercises.values()]
      .filter(
        (e) =>
          e.key !== key &&
          styleOf(e) === wanted &&
          movementOf(e.key) === wantedMovement &&
          !(wanted === "bands" && taken.has(e.key)) &&
          // A sumo deadlift leads with the glutes, but the band deadlift still fits.
          (e.primary[0] === exercise.primary[0] || (wanted === "bands" && e.primary.some((m) => exercise.primary.includes(m)))) &&
          e.metric !== "cardio" &&
          e.metric !== "time" &&
          // A loaded exercise isn't swapped for a bodyweight one (pull-ups,
          // Nordic curls): those depend on strength the weights don't show.
          // Bands themselves count reps, so they're fine for both.
          (wanted === "bands" || e.metric === "weight" || (exercise.metric !== "weight" && from !== "bands")),
      )
      .sort(
        (a, b) =>
          pairs(b) - pairs(a) ||
          (usage.get(b.key) ?? 0) - (usage.get(a.key) ?? 0) ||
          (libraryRank.get(a.key) ?? 999) - (libraryRank.get(b.key) ?? 999),
      );
  const direct = candidates(style)[0]?.key;
  if (direct) return direct;
  if (style === "bands") return bandStandIn[movement] ? (candidates(style, bandStandIn[movement])[0]?.key ?? null) : null;
  if (from !== "egym") return null;
  return paired ?? candidates(style === "free" ? "machines" : "free")[0]?.key ?? null;
};

/**
 * What each exercise in a list becomes in `style` (null = stays as it is).
 * `kept`: other exercises in the same workout that won't change.
 */
export const planSwaps = (data: Data, keys: readonly string[], style: Style, kept: readonly string[] = []): (string | null)[] => {
  const taken = new Set([...keys, ...kept]);
  return keys.map((key) => {
    const to = counterpart(data, key, style, taken);
    if (to) taken.add(to);
    return to;
  });
};

/** A template's items switched to `style`; swapped exercises get their weights estimated when started. */
export const switchTemplate = (data: Data, items: readonly TemplateItem[], style: Style): TemplateItem[] => {
  const swaps = planSwaps(
    data,
    items.map((i) => i.exerciseKey),
    style,
  );
  return items.map((item, i) => {
    const to = swaps[i];
    return to ? { exerciseKey: to, sets: item.sets.map((s) => ({ ...s, weight: null })) } : item;
  });
};

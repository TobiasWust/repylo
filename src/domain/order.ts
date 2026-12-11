/**
 * A sensible order for a workout's exercises: multi-joint lifts first, then
 * isolation for big muscles, then small muscles, core, and cardio last.
 * Exercises done first get the most out of a session (Simão et al. 2012;
 * Nunes et al. 2021), and the big lifts suffer most from fatigue.
 *
 * Within a tier the order is fixed too – legs before chest, back and
 * shoulders, big before small – so after any manual reordering, "optimize"
 * gives the same result again. Only exercises without a done set move.
 */
import { isRecovery, type Muscle } from "./exercises";
import { getExercise, type Data, type WorkoutExercise } from "./model";
import { compoundMovements, movementOf, type Movement } from "./movement";

const bigIsolation: ReadonlySet<Movement> = new Set(["fly", "pullover", "kneeExtension", "kneeFlexion", "kickback"]);
const core: ReadonlySet<Movement> = new Set(["crunch", "legRaise", "stability", "rotation", "backExtension", "carry"]);

/** Order within the tiers: biggest muscles first. Same movement keeps the user's order. */
const movementRank: readonly Movement[] = [
  // multi-joint
  "squat",
  "hinge",
  "lunge",
  "hipThrust",
  "flatPress",
  "inclinePress",
  "dip",
  "verticalPull",
  "row",
  "verticalPress",
  "tricepsPress",
  // isolation, big muscles
  "kneeExtension",
  "kneeFlexion",
  "kickback",
  "fly",
  "pullover",
  // small muscles
  "lateralRaise",
  "rearDelt",
  "frontRaise",
  "uprightRow",
  "shrug",
  "curl",
  "inclineCurl",
  "preacherCurl",
  "hammerCurl",
  "tricepsOverhead",
  "lyingExtension",
  "tricepsPushdown",
  "abduction",
  "adduction",
  "calfRaise",
  "seatedCalfRaise",
  "forearm",
];
const rankOf = (key: string): number => {
  const m = movementOf(key);
  const i = m ? movementRank.indexOf(m) : -1;
  return i < 0 ? movementRank.length : i;
};

/** Body regions: two exercises for the same region feel like "the same again". */
const regionOf: Record<Muscle, string> = {
  quads: "legs",
  hamstrings: "legs",
  glutes: "legs",
  adductors: "legs",
  calves: "legs",
  chest: "chest",
  lats: "back",
  upperBack: "back",
  shoulders: "shoulders",
  rearDelts: "shoulders",
  biceps: "arms",
  triceps: "arms",
  forearms: "arms",
  abs: "core",
  lowerBack: "core",
};

export const orderTier = (data: Data, key: string): number => {
  const exercise = getExercise(data, key);
  if (isRecovery(exercise)) return 4;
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
  const ranked = exercises
    .filter(movable)
    .map((e, i) => {
      const muscle = getExercise(data, e.exerciseKey).primary[0] ?? null;
      return { e, i, tier: orderTier(data, e.exerciseKey), muscle, region: muscle ? regionOf[muscle] : null };
    })
    .sort((a, b) => a.tier - b.tier || rankOf(a.e.exerciseKey) - rankOf(b.e.exerciseKey) || a.i - b.i);
  // Don't hit the same body region twice in a row: within a tier, the next
  // one is the most important exercise for another region (legs, chest, back,
  // shoulders, arms, core), else at least for another muscle, so each rests
  // while another works (Simão et al. 2012). Big lifts still go first; when
  // only one region is left, it simply follows.
  const sorted: WorkoutExercise[] = [];
  let last: { muscle: string | null; region: string | null } = { muscle: null, region: null };
  while (ranked.length > 0) {
    const tier = ranked[0]!.tier;
    const inTier = (x: (typeof ranked)[number]) => x.tier === tier;
    let index = ranked.findIndex((x) => inTier(x) && (x.region === null || x.region !== last.region));
    if (index < 0) index = ranked.findIndex((x) => inTier(x) && (x.muscle === null || x.muscle !== last.muscle));
    const [next] = ranked.splice(Math.max(0, index), 1);
    sorted.push(next!.e);
    last = next!;
  }
  // Moved exercises fill the slots of moved exercises; started ones keep theirs.
  const ids = exercises.map((e) => (movable(e) ? sorted.shift()!.id : e.id));
  return ids.every((id, i) => id === exercises[i]!.id) ? null : ids;
};

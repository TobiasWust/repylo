import type { Actions } from "../db/actions";
import { today } from "../domain/dates";
import type { Data, Template, TemplateItem, TemplateSet, Workout } from "../domain/model";
import { exerciseSessions, isPlanned } from "../domain/stats";
import { suggestProgression } from "../domain/progression";
import { estimateStart } from "../domain/estimate";

/**
 * Today's open workout, or a new one. A workout already marked done stays
 * done: adding from outside (quick start, suggestions, stats) starts another.
 * With `plan`, a new one is only planned (started later); without, a planned
 * one starts now. A new workout isn't in `data` until Evolu's query
 * refreshes, so we return a placeholder object with the new id that callers
 * can add exercises to immediately.
 */
export const ensureTodayWorkout = (data: Data, actions: Actions, templateId: string | null = null, plan = false): Workout => {
  const existing = data.workouts.find((w) => w.date === today() && w.finishedAt === null);
  if (existing) {
    if (templateId && !existing.templateId) actions.updateWorkout(existing.id, { templateId });
    if (!plan && isPlanned(existing)) startPlanned(actions, existing);
    return existing;
  }
  const id = actions.startWorkout(today(), templateId, plan);
  const startedAt = plan ? 0 : Date.now();
  return { id, date: today(), startedAt, finishedAt: null, note: null, templateId, sleep: null, energy: null, exercises: [] };
};

/** Start a planned workout now. One planned for another day moves to today. */
export const startPlanned = (actions: Actions, workout: Workout) =>
  actions.updateWorkout(workout.id, { startedAt: Date.now(), ...(workout.date !== today() && { date: today() }) });

const emptySet: TemplateSet = { weight: null, reps: null, duration: null, distance: null };

/**
 * Sets for a newly added exercise. By default exactly what was done last
 * time, and the progression chip offers the next step. With the "target"
 * setting the progression suggestion is filled in directly, so the user only
 * has to tick sets off.
 */
export const initialSets = (data: Data, exerciseKey: string, workoutId?: string): TemplateSet[] => {
  if (data.settings.prefill === "target") {
    const target = suggestProgression(data, exerciseKey, workoutId);
    if (target) return [...target.sets];
  }
  const last = exerciseSessions(data, exerciseKey, workoutId).at(-1);
  if (last) return last.sets.map((s) => ({ weight: s.weight, reps: s.reps, duration: s.duration, distance: s.distance }));
  // Never done before: an estimated starting point instead of empty sets.
  return [...(estimateStart(data, exerciseKey)?.sets ?? [emptySet, emptySet, emptySet])];
};

/** Template exercises, pre-filled with the latest values where there is history. */
export const templateItems = (data: Data, template: Template, workoutId?: string): TemplateItem[] =>
  template.items.map((item) => ({
    exerciseKey: item.exerciseKey,
    sets:
      exerciseSessions(data, item.exerciseKey, workoutId).length > 0
        ? initialSets(data, item.exerciseKey, workoutId)
        : withEstimate(data, item),
  }));

/**
 * Sets for an exercise that takes another's place when switching equipment:
 * what was done last time, or else as many sets and reps as were planned.
 */
export const switchedSets = (
  data: Data,
  exerciseKey: string,
  planned: readonly TemplateSet[],
  workoutId?: string,
): readonly TemplateSet[] =>
  exerciseSessions(data, exerciseKey, workoutId).length > 0 || planned.length === 0 || planned.some((s) => !s.reps)
    ? initialSets(data, exerciseKey, workoutId)
    : withEstimate(data, {
        exerciseKey,
        sets: planned.map((s) => ({ weight: null, reps: s.reps, duration: null, distance: null })),
      });

/** Keeps a template's sets and reps but fills in an estimated weight where none is set. */
const withEstimate = (data: Data, item: TemplateItem): readonly TemplateSet[] => {
  // Estimated for the template's own reps, so 13 reps get a lighter weight than 10.
  const estimate = estimateStart(data, item.exerciseKey, item.sets[0]?.reps ?? undefined)?.sets[0];
  return item.sets.map((s) => (s.weight == null && estimate?.weight != null ? { ...s, weight: estimate.weight } : s));
};

export const workoutToItems = (workout: Workout): TemplateItem[] =>
  workout.exercises.map((e) => ({
    exerciseKey: e.exerciseKey,
    sets: e.sets.map((s) => ({ weight: s.weight, reps: s.reps, duration: s.duration, distance: s.distance })),
  }));

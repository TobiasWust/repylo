import { useMemo } from "react";
import { parseDay } from "../../domain/dates";
import type { Muscle } from "../../domain/exercises";
import { getExercise } from "../../domain/model";
import { catchUpExercises } from "../../domain/muscle";
import { muscleRecovery } from "../../domain/recovery";
import { formatNumber } from "../../domain/units";
import { Icon } from "../../ui/components";
import { useApp } from "../../ui/context";
import { useFeedback } from "../../ui/feedback";
import { muscleName } from "../../ui/text";
import { ensureTodayWorkout, initialSets } from "../../ui/workoutOps";

/**
 * Under "sets per muscle": the muscles below their weekly target, each with
 * exercises to make up for it. Tapping one adds it to today's workout.
 */
export const CatchUp = ({ sets, target }: { sets: ReadonlyMap<Muscle, number>; target: number }) => {
  const { t, data, actions, lang, open, exerciseName } = useApp();
  const { toast } = useFeedback();
  const short = useMemo(() => {
    const recovery = new Map(muscleRecovery(data).map((r) => [r.muscle, r.readyOn]));
    return [...sets]
      .filter(([, n]) => n < target)
      .sort((a, b) => a[1] - b[1])
      .map(([muscle, n]) => ({ muscle, n, readyOn: recovery.get(muscle) ?? null, exercises: catchUpExercises(data, muscle) }))
      .filter((x) => x.exercises.length > 0);
  }, [data, sets, target]);
  if (short.length === 0) return null;

  const add = (key: string) => {
    const workout = ensureTodayWorkout(data, actions);
    if (!workout.exercises.some((e) => e.exerciseKey === key))
      actions.addItems(workout, [{ exerciseKey: key, sets: initialSets(data, key, workout.id) }]);
    toast(t(`${exerciseName(getExercise(data, key))} im heutigen Training`, `${exerciseName(getExercise(data, key))} in today's workout`));
    open({ type: "workout", id: workout.id });
  };

  return (
    <div className="catch-up">
      <h3 className="field-label">{t("Aufholen", "Catch up")}</h3>
      {short.map(({ muscle, n, readyOn, exercises }) => (
        <div key={muscle} className="catch-up-row">
          <small>
            <strong>{muscleName(muscle, lang)}</strong> · {formatNumber(n, lang, 0)} {t("von", "of")} {target}+ {t("Sätzen", "sets")}
            {readyOn && ` · ${t("erholt ab", "ready from")} ${parseDay(readyOn).toLocaleDateString(lang, { weekday: "long" })}`}
          </small>
          <div className="chips">
            {exercises.map((key) => (
              <button key={key} className="chip" onClick={() => add(key)}>
                <Icon name="plus" size={14} /> {exerciseName(getExercise(data, key))}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

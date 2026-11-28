import { useMemo } from "react";
import { parseDay } from "../../domain/dates";
import type { Muscle } from "../../domain/exercises";
import { getExercise } from "../../domain/model";
import { catchUpExercises } from "../../domain/muscle";
import { muscleRecovery } from "../../domain/recovery";
import { Icon } from "../../ui/components";
import { useApp } from "../../ui/context";
import { useFeedback } from "../../ui/feedback";
import { ensureTodayWorkout, initialSets } from "../../ui/workoutOps";

/**
 * Opened under a muscle's bar in "sets per muscle": exercises for it (your
 * own first, then new ones) – one tap adds it to today's workout.
 */
export const MuscleExercises = ({ muscle }: { muscle: Muscle }) => {
  const { t, data, actions, lang, open, exerciseName } = useApp();
  const { toast } = useFeedback();
  const exercises = useMemo(() => catchUpExercises(data, muscle, 4), [data, muscle]);
  const readyOn = useMemo(() => muscleRecovery(data).find((r) => r.muscle === muscle)?.readyOn ?? null, [data, muscle]);

  const add = (key: string) => {
    const workout = ensureTodayWorkout(data, actions);
    if (!workout.exercises.some((e) => e.exerciseKey === key))
      actions.addItems(workout, [{ exerciseKey: key, sets: initialSets(data, key, workout.id) }]);
    toast(t(`${exerciseName(getExercise(data, key))} im heutigen Training`, `${exerciseName(getExercise(data, key))} in today's workout`));
    open({ type: "workout", id: workout.id });
  };

  return (
    <div className="muscle-exercises">
      {readyOn && (
        <small>
          {t("Noch in Erholung – wieder bereit ab", "Still recovering – ready from")}{" "}
          {parseDay(readyOn).toLocaleDateString(lang, { weekday: "long" })}
        </small>
      )}
      <div className="chips">
        {exercises.map((key) => (
          <button key={key} className="chip" onClick={() => add(key)}>
            <Icon name="plus" size={14} /> {exerciseName(getExercise(data, key))}
          </button>
        ))}
      </div>
    </div>
  );
};

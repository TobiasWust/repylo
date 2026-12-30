import { useRef, useState, type ReactNode } from "react";
import { today } from "../../domain/dates";
import { isRepsOnly } from "../../domain/exercises";
import {
  getExercise,
  goalFor,
  defaultRest,
  type SetEntry,
  type TemplateSet,
  type Workout as WorkoutModel,
  type WorkoutExercise,
} from "../../domain/model";
import { repRange, suggestProgression } from "../../domain/progression";
import { detectPrs, hasValue } from "../../domain/stats";
import { setFeedback } from "../../domain/coach";
import { tipsFor } from "../../domain/tips";
import { estimateStart } from "../../domain/estimate";
import { TipsList } from "../../ui/Tips";
import { formatNumber, fromUnit, toUnit } from "../../domain/units";
import { Icon, NumberField, Segmented } from "../../ui/components";
import { useApp } from "../../ui/context";
import { useFeedback } from "../../ui/feedback";
import { equipmentName, formatDate, muscleName } from "../../ui/text";
import { Sticker } from "../../ui/stickers";
import { describeSets, prMessage, progressionLabel } from "./format";
import { DurationField, Stepper } from "./SetInputs";
import { weightStep } from "./weightStep";
import { CoachLine } from "./CoachLine";
import { useInitialIds } from "../../ui/motion";
import { useSwipe } from "../../ui/swipe";
import { ReplaceSheet } from "./ReplaceSheet";
import { movementBenefit, varietyHint } from "../../domain/variety";
import { enoughAlready } from "../../domain/sessionVolume";
import { initialSets as startingSets } from "../../ui/workoutOps";

export const ExerciseBlock = ({
  workout,
  entry,
  order,
  handle,
  added = false,
  open: isOpen,
  onToggle,
  onOpen,
}: {
  workout: WorkoutModel;
  entry: WorkoutExercise;
  /** Exercise ids in the order trained (done first, then as shown), to know what came before. */
  order: readonly string[];
  /** Drag handle for reordering, if this card can be moved. */
  handle?: ReactNode;
  /** Added after the workout was opened: slides in. */
  added?: boolean;
  /** Collapsed cards show one line; tapping it opens the card. */
  open: boolean;
  onToggle: () => void;
  /** Opens another exercise (after replacing this one). */
  onOpen: (id: string) => void;
}) => {
  const app = useApp();
  const { t, data, actions, open, lang, exerciseName } = app;
  const { startRest, celebrate, confirm, toast } = useFeedback();
  const exercise = getExercise(data, entry.exerciseKey);
  const unit = data.settings.unit;
  const repsOnly = isRepsOnly(exercise);
  const progression = suggestProgression(data, entry.exerciseKey, workout.id);
  const feedback = setFeedback(data, workout.id, entry.exerciseKey, entry.sets);
  const estimate = progression ? null : estimateStart(data, entry.exerciseKey);
  const [showNote, setShowNote] = useState(!!entry.note || repsOnly);
  const [menu, setMenu] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [replacing, setReplacing] = useState(false);
  // Read the clock once per mount; render must stay pure.
  const [mountedAt] = useState(Date.now);
  // Values committed on blur aren't in `data` until Evolu's query refreshes.
  // Tapping ✓ right after typing must still see them (for PR detection).
  const pending = useRef(new Map<string, Partial<TemplateSet>>());
  // Small animations: the set just ticked off, sets on their way out, and
  // sets added since the workout was opened.
  const [justDone, setJustDone] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set());
  const initialSets = useInitialIds(entry.sets.map((x) => x.id));
  // Collapsed cards can be swiped away to drop an exercise from today's
  // workout; the toast offers to bring it back with its sets.
  const removeWithUndo = () => {
    actions.removeExercise(workout, entry.id);
    toast(t(`Entfernt: ${exerciseName(exercise)}`, `Removed: ${exerciseName(exercise)}`), {
      label: t("Rückgängig", "Undo"),
      run: () => actions.restoreExercise(entry),
    });
  };
  const swipe = useSwipe(removeWithUndo);
  // "Do it anyway" for the enough-already note, for this visit.
  const [keepAnyway, setKeepAnyway] = useState(false);

  const removeSet = (id: string) => {
    setLeaving((current) => new Set(current).add(id));
    // Let the row fold away before it's gone.
    setTimeout(() => actions.removeSet(id), 220);
  };

  const commit = (set: SetEntry, values: Partial<TemplateSet>) => {
    pending.current.set(set.id, { ...pending.current.get(set.id), ...values });
    actions.updateSet(set.id, values);
  };

  const current = (set: SetEntry): SetEntry => ({ ...set, ...pending.current.get(set.id) });

  const stepWeight = (set: SetEntry, direction: -1 | 1) => {
    const step = weightStep(exercise.equipment, unit);
    const value = toUnit(current(set).weight ?? 0, unit);
    const next = Math.max(0, Math.round((value + direction * step) / step) * step);
    commit(set, { weight: fromUnit(next, unit) });
  };
  const stepReps = (set: SetEntry, direction: -1 | 1) => commit(set, { reps: Math.max(0, (current(set).reps ?? 0) + direction) });
  // Holds go in 5 s steps, stretching in whole minutes.
  const durationStep = exercise.pattern === "mobility" ? 60 : 5;
  const stepDuration = (set: SetEntry, direction: -1 | 1) => {
    const next = Math.round(((current(set).duration ?? 0) + direction * durationStep) / durationStep) * durationStep;
    commit(set, { duration: Math.max(0, next) });
  };

  const toggleDone = (set: SetEntry) => {
    const merged = current(set);
    actions.updateSet(set.id, { done: !set.done });
    setJustDone(set.done ? null : set.id);
    // Rest timer and confetti only make sense live, not when backfilling.
    if (set.done || !hasValue(merged) || workout.date !== today()) return;
    const goal = data.exerciseGoals.get(entry.exerciseKey);
    startRest(goal ? defaultRest[goal] : data.settings.restSeconds);
    const prs = detectPrs(data, workout.id, merged);
    if (prs[0]) celebrate(prMessage(app, prs[0], exerciseName(exercise)));
  };

  const applyProgression = () => {
    if (!progression) return;
    progression.sets.forEach((values, i) => {
      const existing = entry.sets[i];
      if (existing && !existing.done) commit(existing, values);
      else if (!existing) actions.addSet(workout.id, entry.id, entry.exerciseKey, values, entry.sets.length + i);
    });
  };

  const doneSets = entry.sets.filter((s) => s.done).length;
  // Its main muscle already got plenty from the exercises above: it may skip today.
  const load = doneSets === 0 && !keepAnyway ? enoughAlready(data, workout, entry.id, order) : null;
  // Weeks of only this movement for the muscle: suggest another, before any set is done.
  const variety =
    doneSets === 0 && (data.dismissedUntil.get(`vary:${entry.exerciseKey}`) ?? 0) < mountedAt
      ? varietyHint(data, entry.exerciseKey, workout.id)
      : null;
  const finished = entry.sets.length > 0 && doneSets === entry.sets.length;

  if (!isOpen)
    return (
      <section
        className={`card exercise-card collapsed ${finished ? "finished" : ""} ${added ? "entering" : ""}`}
        style={swipe.style}
        {...swipe.handlers}
      >
        {handle}
        <button className="exercise-row" onClick={onToggle} aria-expanded={false}>
          <span className="list-main">
            <strong>{exerciseName(exercise)}</strong>
            <small>{describeSets(app, entry.sets, exercise.metric) || equipmentName(exercise.equipment, lang)}</small>
          </span>
          {finished ? (
            <Sticker name="ok" size={26} />
          ) : (
            <span className={`set-count ${doneSets > 0 ? "started" : ""}`}>
              {doneSets}/{entry.sets.length}
            </span>
          )}
        </button>
      </section>
    );

  // The suggestion chip only shows while the sets don't already hold it and there's something left to do.
  const alreadyApplied =
    !!progression &&
    (finished ||
      progression.sets.every((p, i) => {
        const s = entry.sets[i];
        return !!s && (s.done || (s.weight === p.weight && s.reps === p.reps && s.duration === p.duration));
      }));
  // "How did it feel?" only once all sets are done, and only when the answer changes the next step:
  // close to the top of the rep range, where "easy" means more weight right away.
  const [, repMax] = repRange[goalFor(data, entry.exerciseKey)];
  const lowestReps = Math.min(...entry.sets.map((s) => s.reps ?? 0));
  const showEffort =
    data.settings.effortCheck &&
    (exercise.metric === "weight" || exercise.metric === "bodyweight") &&
    finished &&
    (entry.effort !== null || lowestReps >= repMax - 3);

  const weightLabel = exercise.metric === "bodyweight" ? `+${unit}` : unit;
  const showPlates = exercise.equipment === "barbell";

  return (
    <section className={`card exercise-card ${added ? "entering" : ""}`}>
      <div className="exercise-head">
        {handle}
        <button className="exercise-title" onClick={() => open({ type: "exercise", key: entry.exerciseKey })}>
          <strong>{exerciseName(exercise)}</strong>
          <small>
            {equipmentName(exercise.equipment, lang)} · {t("Statistik", "Stats")} ›
          </small>
        </button>
        {showPlates && (
          <button
            className="icon-button"
            onClick={() => open({ type: "plates", weight: Math.max(0, ...entry.sets.map((x) => x.weight ?? 0)) || undefined })}
            aria-label={t("Scheibenrechner", "Plate calculator")}
          >
            <Sticker name="plate" size={26} />
          </button>
        )}
        {tipsFor(entry.exerciseKey, lang) && (
          <button
            className={`icon-button ${showTips ? "selected" : ""}`}
            onClick={() => setShowTips(!showTips)}
            aria-label={t("Technik-Tipps", "Technique tips")}
            aria-pressed={showTips}
          >
            <Sticker name="bulb" size={26} />
          </button>
        )}
        <button className="icon-button" onClick={() => setMenu(!menu)} aria-label={t("Mehr", "More")}>
          <Icon name="more" />
        </button>
        <button className="icon-button" onClick={onToggle} aria-expanded={true} aria-label={t("Einklappen", "Collapse")}>
          <Icon name="up" />
        </button>
      </div>
      {menu && (
        <div className="chips">
          <button className="chip" onClick={() => setReplacing(true)}>
            <Icon name="sync" size={16} /> {t("Ersetzen", "Replace")}
          </button>
          <button className="chip" onClick={() => setShowNote(true)}>
            <Icon name="note" size={16} /> {t("Notiz", "Note")}
          </button>
          <button
            className="chip danger"
            onClick={async () => {
              const ok = await confirm({
                title: t("Übung aus diesem Training entfernen?", "Remove exercise from this workout?"),
                confirmLabel: t("Entfernen", "Remove"),
                danger: true,
              });
              if (ok) actions.removeExercise(workout, entry.id);
            }}
          >
            <Icon name="trash" size={16} /> {t("Entfernen", "Remove")}
          </button>
        </div>
      )}

      {showTips && <TipsList exerciseKey={entry.exerciseKey} />}
      {replacing && <ReplaceSheet workout={workout} entry={entry} onClose={() => setReplacing(false)} onReplaced={onOpen} />}

      {!progression && estimate && (
        <div className="progress-hint">
          <small>
            {estimate.basedOn.length > 0
              ? t(
                  `Neu: Startwerte geschätzt aus ${estimate.basedOn.map((k) => exerciseName(getExercise(data, k))).join(" und ")}`,
                  `New: starting values estimated from ${estimate.basedOn.map((k) => exerciseName(getExercise(data, k))).join(" and ")}`,
                )
              : t("Neu: Startwerte geschätzt – lieber leichter anfangen", "New: estimated starting values – better start light")}
          </small>
          {entry.sets.every((s) => s.weight == null && !s.done) && estimate.sets[0]?.weight != null && (
            <button
              className="suggest-chip"
              onClick={() => estimate.sets.forEach((values, i) => entry.sets[i] && commit(entry.sets[i]!, values))}
            >
              <span className="with-sticker">
                <Sticker name="bulb" size={22} /> {t("Schätzung übernehmen", "Use estimate")}
              </span>
              <small>{describeSets(app, estimate.sets, exercise.metric)}</small>
            </button>
          )}
        </div>
      )}

      {progression && (
        <div className="progress-hint">
          <small>
            {t("Letztes Mal", "Last time")} ({formatDate(progression.last.date, lang)}):{" "}
            <strong>{describeSets(app, progression.last.sets, exercise.metric)}</strong>
            {repsOnly && progression.last.note && ` · ${progression.last.note}`}
          </small>
          {progression.kind !== "repeat" && !alreadyApplied && (
            <button className="suggest-chip" onClick={applyProgression}>
              <span className="with-sticker">
                <Sticker name="bulb" size={22} /> {progressionLabel(app, progression)}
              </span>
              <small>{describeSets(app, progression.sets, exercise.metric)}</small>
            </button>
          )}
        </div>
      )}

      {load && (
        <div className="progress-hint variety-hint">
          <span>
            {t(
              `${muscleName(load.muscle, lang)} hat heute schon ${formatNumber(load.sets, lang, 0)} Sätze`,
              `${muscleName(load.muscle, lang)} already had ${formatNumber(load.sets, lang, 0)} sets today`,
            )}
            {load.from.length > 0 && ` (${load.from.map((k) => exerciseName(getExercise(data, k))).join(", ")})`}.{" "}
            {t(
              "Mehr bringt heute kaum noch etwas – du kannst die Übung weglassen oder an einem anderen Tag machen.",
              "More adds little today – you can skip it or do it on another day.",
            )}
          </span>
          <div className="chips">
            <button className="chip" onClick={removeWithUndo}>
              <Icon name="close" size={16} /> {t("Heute weglassen", "Skip today")}
            </button>
            <button className="chip" onClick={() => setKeepAnyway(true)}>
              {t("Trotzdem machen", "Do it anyway")}
            </button>
          </div>
        </div>
      )}
      {!load && variety && (
        <div className="progress-hint variety-hint">
          <span>
            {t(
              `Seit ${variety.weeks} Wochen (${variety.sessions} Einheiten) nur diese Bewegung. Zur Abwechslung: `,
              `Only this movement for ${variety.weeks} weeks (${variety.sessions} sessions). For a change: `,
            )}
            <strong>{exerciseName(getExercise(data, variety.suggestion))}</strong>
            {movementBenefit[variety.movement] && ` – ${movementBenefit[variety.movement]![lang === "de" ? "de" : "en"]}`}.
          </span>
          <div className="chips">
            <button
              className="chip"
              onClick={() =>
                onOpen(
                  actions.replaceExercise(workout, entry.id, variety.suggestion, startingSets(data, variety.suggestion, workout.id)) ??
                    entry.id,
                )
              }
            >
              <Icon name="sync" size={16} /> {t("Heute tauschen", "Swap today")}
            </button>
            <button className="chip" onClick={() => actions.dismiss(`vary:${entry.exerciseKey}`, 28)}>
              {t("Später", "Later")}
            </button>
          </div>
        </div>
      )}

      <div className="set-table">
        <div className="set-row set-header">
          <span>#</span>
          {(exercise.metric === "weight" || exercise.metric === "bodyweight") && (
            <>
              <span className={repsOnly ? "span2" : undefined}>{t("Wdh.", "Reps")}</span>
              {!repsOnly && <span>{weightLabel}</span>}
            </>
          )}
          {exercise.metric === "time" && <span className="span2">{t("Zeit", "Time")}</span>}
          {exercise.metric === "cardio" && (
            <>
              <span>{t("Zeit", "Time")}</span>
              <span>km</span>
            </>
          )}
          <span />
          <span />
        </div>
        {entry.sets.map((set, i) => (
          <div
            key={set.id}
            className={[
              "set-row",
              set.done && "done",
              justDone === set.id && set.done && "just-done",
              !initialSets.has(set.id) && "entering",
              leaving.has(set.id) && "leaving",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <span className="set-index">{i + 1}</span>
            {(exercise.metric === "weight" || exercise.metric === "bodyweight") && (
              <>
                <span className={repsOnly ? "span2" : undefined}>
                  <Stepper label={t("Wiederholungen", "Reps")} onStep={(d) => stepReps(set, d)}>
                    <NumberField
                      label={t("Wiederholungen", "Reps")}
                      value={set.reps}
                      decimals={false}
                      placeholder="–"
                      onCommit={(v) => commit(set, { reps: v })}
                    />
                  </Stepper>
                </span>
                {!repsOnly && (
                  <Stepper label={weightLabel} onStep={(d) => stepWeight(set, d)}>
                    <NumberField
                      label={weightLabel}
                      value={set.weight == null ? null : Math.round(toUnit(set.weight, unit) * 100) / 100}
                      placeholder={exercise.metric === "bodyweight" ? "0" : "–"}
                      onCommit={(v) => commit(set, { weight: v == null ? null : fromUnit(v, unit) })}
                    />
                  </Stepper>
                )}
              </>
            )}
            {exercise.metric === "time" && (
              <span className="span2">
                <Stepper label={t("Zeit", "Time")} onStep={(d) => stepDuration(set, d)}>
                  <DurationField
                    label={t("Zeit", "Time")}
                    minutes={exercise.pattern === "mobility"}
                    value={set.duration}
                    onCommit={(v) => commit(set, { duration: v })}
                  />
                </Stepper>
              </span>
            )}
            {exercise.metric === "cardio" && (
              <>
                <DurationField label={t("Zeit", "Time")} minutes value={set.duration} onCommit={(v) => commit(set, { duration: v })} />
                <NumberField
                  label="km"
                  value={set.distance == null ? null : set.distance / 1000}
                  placeholder="–"
                  onCommit={(v) => commit(set, { distance: v == null ? null : v * 1000 })}
                />
              </>
            )}
            <button className={`check ${set.done ? "on" : ""}`} onClick={() => toggleDone(set)} aria-label={t("Satz erledigt", "Set done")}>
              <Icon name="check" size={18} />
            </button>
            <button
              className="mini-button ghost"
              tabIndex={-1}
              onClick={() => removeSet(set.id)}
              aria-label={t("Satz löschen", "Delete set")}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
      </div>
      {feedback && (feedback.kind === "fewerReps" || feedback.kind === "lighter") && (
        <CoachLine feedback={feedback} metric={exercise.metric} />
      )}
      {showEffort && (
        <div className="effort">
          <div className="field-label">{t("Wie hat sich die Übung angefühlt?", "How did the exercise feel?")}</div>
          <Segmented<"" | "1" | "2" | "3">
            label={t("Anstrengung", "Effort")}
            value={entry.effort ? (String(entry.effort) as "1" | "2" | "3") : ""}
            onChange={(v) => v && actions.setExerciseEffort(entry.id, Number(v) as 1 | 2 | 3)}
            options={[
              { value: "1", label: t("Leicht", "Easy") },
              { value: "2", label: t("Passend", "Right") },
              { value: "3", label: t("Am Limit", "At the limit") },
            ]}
          />
        </div>
      )}
      <button
        className="button small full"
        onClick={() => actions.addSet(workout.id, entry.id, entry.exerciseKey, entry.sets.at(-1), (entry.sets.at(-1)?.position ?? -1) + 1)}
      >
        <Icon name="plus" size={16} /> {t("Satz", "Set")}
      </button>
      {showNote && (
        <textarea
          className="text-input note"
          defaultValue={entry.note ?? ""}
          placeholder={
            repsOnly
              ? t("Welches Band? (z. B. rot, doppelt)", "Which band? (e.g. red, doubled)")
              : t("Notiz zur Übung (z. B. Sitzhöhe 4)", "Exercise note (e.g. seat height 4)")
          }
          onBlur={(e) => e.target.value !== (entry.note ?? "") && actions.updateExerciseNote(entry.id, e.target.value)}
        />
      )}
    </section>
  );
};

import { useEffect, useState, type ReactNode } from "react";
import { parseDay, today } from "../../domain/dates";
import { getExercise, type WorkoutExercise } from "../../domain/model";
import { hasValue, isPlanned, looksUnchecked, workoutTimes } from "../../domain/stats";
import { Icon } from "../../ui/components";
import { useApp } from "../../ui/context";
import { useFeedback } from "../../ui/feedback";
import { ExercisePicker } from "../../ui/ExercisePicker";
import { formatDate, formatTimes, styleName } from "../../ui/text";
import { initialSets, switchedSets, startPlanned } from "../../ui/workoutOps";
import { needsSwap, planSwaps } from "../../domain/switch";
import { optimizedOrder } from "../../domain/order";
import { StyleSheet } from "../../ui/StyleSheet";
import { DatePill } from "../../ui/DateField";
import { useWakeLock } from "./useWakeLock";
import { ExerciseBlock } from "./ExerciseBlock";
import { CopySheet } from "./CopySheet";
import { SaveTemplateSheet } from "./SaveTemplateSheet";
import { Readiness } from "./Readiness";
import { SummarySheet } from "./SummarySheet";
import { TimeSheet } from "./TimeSheet";
import { useSortable } from "../../ui/sortable";

const isFinished = (e: WorkoutExercise) => e.sets.length > 0 && e.sets.every((s) => s.done);
const firstOpen = (exercises: readonly WorkoutExercise[]): string | null =>
  (exercises.find((e) => !isFinished(e)) ?? exercises[0])?.id ?? null;

export const WorkoutScreen = ({ id }: { id: string }) => {
  const { t, data, actions, back, lang } = useApp();
  const { confirm, toast } = useFeedback();
  const [sheet, setSheet] = useState<"add" | "copy" | "template" | "summary" | "time" | "switch" | null>(null);
  // Comment, template and delete live behind "More" – rarely needed mid-workout.
  const [more, setMore] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const workout = data.workouts.find((w) => w.id === id);
  const planned = !!workout && isPlanned(workout);
  useWakeLock(workout?.date === today() && !planned);
  // Exercises there when the screen opened (null while still loading); later ones slide in.
  const [initialExercises] = useState(() => (workout ? new Set(workout.exercises.map((e) => e.id)) : null));
  // The progress counter bumps when it changes, not when the screen opens.
  const doneCount = workout?.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0) ?? 0;
  const [openedWith] = useState(doneCount);
  // Ticking off the first set of a planned workout starts it – easy to forget otherwise.
  useEffect(() => {
    if (workout && planned && doneCount > 0) startPlanned(actions, workout);
  }, [workout, planned, doneCount, actions]);
  // A workout that was already finished when opened (e.g. from History) is
  // being looked at, not trained: everything starts collapsed.
  const [reviewing] = useState(() => workout?.finishedAt != null);
  // Finished before this "Done": the button goes, the summary sheet can stay open.
  const finishedBefore = workout?.finishedAt != null && sheet !== "summary";
  // One exercise is open at a time; the rest show one line each. Starts on the
  // first exercise with sets left. null = all collapsed on purpose.
  const [chosen, setChosen] = useState<string | null | undefined>(() =>
    !workout ? undefined : reviewing ? null : firstOpen(workout.exercises),
  );
  // A chosen exercise that's gone (replaced, deleted, not loaded yet) falls back to the next one to do.
  const openId = !workout
    ? null
    : chosen === null
      ? null
      : workout.exercises.some((e) => e.id === chosen)
        ? chosen
        : reviewing
          ? null
          : firstOpen(workout.exercises);
  // Finished exercises move into "Done", except the open one – it stays put
  // until you move on, so the last set can still be corrected.
  const finished = (e: WorkoutExercise) => e.id !== openId && isFinished(e);
  const active = workout?.exercises.filter((e) => !finished(e)) ?? [];
  // Exercises still to do can be dragged into a new order. Done ones keep their slots.
  const sortable = useSortable(
    active.map((e) => e.id),
    (ids) => {
      if (!workout) return;
      const next = [...ids];
      actions.reorderExercises(workout.exercises.map((e) => (finished(e) ? e.id : next.shift()!)));
    },
  );

  if (!workout)
    return (
      <div className="screen overlay-screen">
        <header className="overlay-header">
          <button className="icon-button" onClick={back}>
            <Icon name="back" />
          </button>
        </header>
        <p className="hint">{t("Lädt …", "Loading …")}</p>
      </div>
    );

  const times = workoutTimes(workout);
  // Adding to today's finished workout means it isn't finished after all: it
  // opens again (no end time, "Done" is back). Older workouts keep theirs.
  const reopenIfToday = () => {
    if (workout.finishedAt !== null && workout.date === today()) actions.updateWorkout(workout.id, { finished: false });
  };
  // Not-yet-started exercises in a better order (big lifts first), if it differs.
  const betterOrder = optimizedOrder(data, workout.exercises);
  const done = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  const total = workout.exercises.reduce((n, e) => n + e.sets.length, 0);
  const started = workout.exercises.filter((e) => e.sets.some((s) => s.done));
  const unstarted = workout.exercises.filter((e) => !started.includes(e));
  const exclude = new Set(workout.exercises.map((e) => e.exerciseKey));
  const completed = workout.exercises.filter(finished);
  // The order you train in: finished exercises came first, then the list as shown.
  const shownOrder = [...completed.map((e) => e.id), ...sortable.order];
  const block = (e: WorkoutExercise, handle?: ReactNode) => (
    <ExerciseBlock
      key={e.id}
      workout={workout}
      entry={e}
      order={shownOrder}
      handle={handle}
      added={initialExercises !== null && !initialExercises.has(e.id)}
      open={e.id === openId}
      onToggle={() => setChosen(e.id === openId ? null : e.id)}
      onOpen={setChosen}
    />
  );

  return (
    <div className="screen overlay-screen">
      <header className="overlay-header">
        <button className="icon-button" onClick={back} aria-label={t("Zurück", "Back")}>
          <Icon name="back" />
        </button>
        <div className="overlay-title">
          <h1>{planned ? t("Geplantes Training", "Planned workout") : t("Training", "Workout")}</h1>
          <div className="overlay-sub">
            <DatePill
              value={workout.date}
              onChange={(date) => {
                // Moving a workout to another day keeps its clock times.
                const shift = times ? parseDay(date).getTime() - parseDay(workout.date).getTime() : 0;
                actions.updateWorkout(workout.id, {
                  date,
                  ...(times && {
                    startedAt: workout.startedAt + shift,
                    ...(workout.finishedAt !== null && { finishedAt: workout.finishedAt + shift }),
                  }),
                });
              }}
            >
              {formatDate(workout.date, lang, "long")}
            </DatePill>
            <button className="time-pill" onClick={() => setSheet("time")}>
              {planned
                ? t("Noch nicht gestartet", "Not started yet")
                : times
                  ? `${times.end === null && workout.finishedAt === null ? t("seit ", "since ") : ""}${formatTimes(times, lang)}`
                  : t("Uhrzeit eintragen", "Add time")}
            </button>
          </div>
        </div>
        {total > 0 && (
          <span
            key={done}
            className={["progress-pill", done !== openedWith && "bump", done === total && "complete"].filter(Boolean).join(" ")}
          >
            {done}/{total}
          </span>
        )}
      </header>

      {looksUnchecked(workout) && (
        <div className="card check-card">
          <p>
            {t(
              "Kein Satz abgehakt und gleich wieder beendet. Hast du das so trainiert? Sonst verfälscht es deine Statistik.",
              "No set ticked off and closed right away. Did you train it like that? Otherwise it skews your stats.",
            )}
          </p>
          <div className="action-grid">
            <button
              className="button dark"
              onClick={() => {
                for (const e of workout.exercises) for (const s of e.sets) if (hasValue(s)) actions.updateSet(s.id, { done: true });
              }}
            >
              <Icon name="check" /> {t("Alles abhaken", "Tick all off")}
            </button>
            <button
              className="button"
              onClick={async () => {
                const ok = await confirm({
                  title: t("Dieses Training löschen?", "Delete this workout?"),
                  confirmLabel: t("Löschen", "Delete"),
                  danger: true,
                });
                if (!ok) return;
                actions.deleteWorkout(workout);
                back();
              }}
            >
              <Icon name="trash" /> {t("Löschen", "Delete")}
            </button>
          </div>
        </div>
      )}

      {!planned && <Readiness workout={workout} />}

      {workout.exercises.length === 0 && (
        <div className="card hero empty-workout">
          {workout.date === today() ? (
            <>
              <h2>{t("Was steht heute an?", "What’s on today?")}</h2>
              <p>
                {t(
                  "Füge Übungen hinzu oder übernimm eine Vorlage bzw. ein früheres Training.",
                  "Add exercises, or copy a template or past workout.",
                )}
              </p>
            </>
          ) : (
            <>
              <h2>{t("Was hast du gemacht?", "What did you do?")}</h2>
              <p>
                {t(
                  "Trag die Übungen nach – oder übernimm ein ähnliches Training und pass die Werte an.",
                  "Add the exercises – or copy a similar workout and adjust the numbers.",
                )}
              </p>
            </>
          )}
        </div>
      )}

      <div className={`stack ${sortable.dragging ? "sorting" : ""}`}>
        {sortable.order.map((id) => {
          const e = active.find((x) => x.id === id)!;
          return (
            <div key={id} {...sortable.item(id)}>
              {block(
                e,
                active.length > 1 && (
                  <button className="drag-handle" aria-label={t("Verschieben (Pfeiltasten)", "Move (arrow keys)")} {...sortable.handle(id)}>
                    <Icon name="grip" />
                  </button>
                ),
              )}
            </div>
          );
        })}
      </div>
      {completed.length > 0 && (
        <section className="stack done-exercises" aria-label={t("Erledigt", "Done")}>
          <h2 className="section-label">
            {t("Erledigt", "Done")} · {completed.length}
          </h2>
          {completed.map((e) => block(e))}
        </section>
      )}

      <div className="action-grid">
        <button className="button dark" onClick={() => setSheet("add")}>
          <Icon name="plus" /> {t("Übung", "Exercise")}
        </button>
        <button className="button yellow" onClick={() => setSheet("copy")}>
          <Icon name="copy" /> {t("Übernehmen", "Copy from")}
        </button>
      </div>

      {/* A finished workout (opened from History, or logged afterwards) has
          nothing left to finish: just "More", and back to leave. */}
      <div className={finishedBefore ? "" : "action-grid"}>
        <button className={`button ${finishedBefore ? "full" : ""}`} onClick={() => setMore(!more)} aria-expanded={more}>
          <Icon name="more" /> {t("Mehr", "More")}
        </button>
        {planned ? (
          <button className="button pink" onClick={() => startPlanned(actions, workout)}>
            <Icon name="bolt" /> {t("Jetzt starten", "Start now")}
          </button>
        ) : (
          !finishedBefore && (
            <button
              className="button pink"
              onClick={() => {
                actions.updateWorkout(workout.id, { finished: true });
                // An empty workout has nothing to summarise.
                if (workout.exercises.some((e) => e.sets.some(hasValue))) setSheet("summary");
                else back();
              }}
            >
              <Icon name="check" /> {t("Fertig", "Done")}
            </button>
          )
        )}
      </div>
      {more && (
        <div className="chips center">
          <button className="chip" onClick={() => setNoteOpen(true)}>
            <Icon name="note" size={16} /> {t("Kommentar", "Comment")}
          </button>
          {!finishedBefore && (
            <button
              className="chip"
              disabled={!betterOrder}
              onClick={() => {
                if (!betterOrder) return;
                const before = workout.exercises.map((e) => e.id);
                actions.reorderExercises(betterOrder);
                toast(t("Reihenfolge optimiert: große Übungen zuerst", "Order optimized: big lifts first"), {
                  label: t("Rückgängig", "Undo"),
                  run: () => actions.reorderExercises(before),
                });
                setMore(false);
              }}
            >
              <Icon name="up" size={16} /> {t("Reihenfolge optimieren", "Optimize order")}
            </button>
          )}
          <button className="chip" disabled={workout.exercises.length === 0} onClick={() => setSheet("switch")}>
            <Icon name="sync" size={16} /> {t("Geräte umstellen", "Switch equipment")}
          </button>
          <button className="chip" disabled={workout.exercises.length === 0} onClick={() => setSheet("template")}>
            <Icon name="bookmark" size={16} /> {t("Als Vorlage", "Save template")}
          </button>
          <button
            className="chip danger"
            onClick={async () => {
              const ok = await confirm({
                title: t("Dieses Training löschen?", "Delete this workout?"),
                message: t("Alle Sätze darin sind dann weg.", "All its sets will be gone."),
                confirmLabel: t("Löschen", "Delete"),
                danger: true,
              });
              if (!ok) return;
              actions.deleteWorkout(workout);
              back();
            }}
          >
            <Icon name="trash" size={16} /> {t("Training löschen", "Delete workout")}
          </button>
        </div>
      )}
      {(noteOpen || !!workout.note) && (
        <textarea
          className="text-input note"
          defaultValue={workout.note ?? ""}
          autoFocus={noteOpen && !workout.note}
          placeholder={t("Kommentar zum Training (wie lief’s?)", "Workout comment (how did it go?)")}
          onBlur={(e) => e.target.value !== (workout.note ?? "") && actions.updateWorkout(workout.id, { note: e.target.value })}
        />
      )}

      {sheet === "add" && (
        <ExercisePicker
          exclude={exclude}
          onClose={() => setSheet(null)}
          onPick={(key) => {
            reopenIfToday();
            setChosen(actions.addExercise(workout, key, initialSets(data, key, workout.id)));
            setSheet(null);
          }}
        />
      )}
      {sheet === "time" && <TimeSheet workout={workout} onClose={() => setSheet(null)} />}
      {sheet === "switch" && (
        <StyleSheet
          title={t("Geräte umstellen", "Switch equipment")}
          keys={unstarted.map((e) => e.exerciseKey)}
          kept={started.map((e) => e.exerciseKey)}
          hint={t(
            "Tauscht die noch nicht begonnenen Übungen gegen die gleiche Bewegung an anderen Geräten. Der Fortschritt bleibt verknüpft – außer bei Bändern und Körpergewicht, da gibt es keine kg.",
            "Swaps exercises you haven't started for the same movement on other equipment. Progress stays linked – except for bands and bodyweight, which have no weight.",
          )}
          onClose={() => setSheet(null)}
          onPick={(style) => {
            // In place, with estimated weights; exercises with done sets stay.
            const swaps = planSwaps(
              data,
              unstarted.map((e) => e.exerciseKey),
              style,
              started.map((e) => e.exerciseKey),
            );
            unstarted.forEach((e, i) => {
              const to = swaps[i];
              if (to) actions.replaceExercise(workout, e.id, to, switchedSets(data, to, e.sets, workout.id));
            });
            const swapped = swaps.filter(Boolean).length;
            // On a day without a gym, say what still needs one.
            const left =
              style === "bands" || style === "bodyweight"
                ? unstarted.filter((e, i) => !swaps[i] && needsSwap(getExercise(data, e.exerciseKey), style)).length
                : 0;
            toast(
              t(`${swapped} Übungen auf ${styleName(style, t)} umgestellt`, `Switched ${swapped} exercises to ${styleName(style, t)}`) +
                (left > 0 ? t(` – ${left} ohne passende Übung bleiben`, ` – ${left} without a match stay`) : ""),
            );
            setSheet(null);
            setMore(false);
          }}
        />
      )}
      {sheet === "copy" && <CopySheet workout={workout} onAdded={reopenIfToday} onClose={() => setSheet(null)} />}
      {sheet === "template" && <SaveTemplateSheet workout={workout} onClose={() => setSheet(null)} />}
      {sheet === "summary" && (
        <SummarySheet
          workoutId={workout.id}
          onClose={() => {
            setSheet(null);
            back();
          }}
        />
      )}
    </div>
  );
};

import { useMemo, useState } from "react";
import { addDays, today, weekStart } from "../../domain/dates";
import { getExercise } from "../../domain/model";
import { computeSuggestions, homePauseKey } from "../../domain/suggestions";
import { recoveryDays, hasValue, isPlanned, majorMuscles, recentPrs, trainedDays, weekStreak } from "../../domain/stats";
import { muscleRecovery } from "../../domain/recovery";
import { InstallCard } from "../../ui/InstallCard";
import { SupportCard } from "../../ui/SupportCard";
import { PlanSheet } from "../../ui/PlanSheet";
import { Icon } from "../../ui/components";
import { Sticker } from "../../ui/stickers";
import { previousMonth } from "../../domain/review";
import { isDeloadWeek } from "../../domain/progression";
import { useApp } from "../../ui/context";
import { formatDate, monthName, muscleName, plural } from "../../ui/text";
import { ensureTodayWorkout, templateItems } from "../../ui/workoutOps";
import { SuggestionCard } from "./SuggestionCard";
import { GoalRing } from "./GoalRing";
import { DayCard } from "./DayCard";
import { useLastSeen } from "../../ui/motion";

const tileColors = ["var(--yellow)", "var(--pink)", "var(--mint)", "var(--lavender)", "var(--sky)"];

export const Home = () => {
  const app = useApp();
  const { t, data, actions, open, lang, exerciseName, setTab } = app;
  const todays = data.workouts.find((w) => w.date === today());
  // Planned for today and not started yet; or planned for an earlier day and never started.
  const planned = data.workouts.find((w) => w.date === today() && isPlanned(w));
  const stale = data.workouts.find((w) => w.date < today() && isPlanned(w));
  // Read the clock once per mount; render must stay pure.
  const [now] = useState(Date.now);
  // Recompute when data changes; "now" is fixed per render on purpose.
  // One suggestion at a time keeps the home screen calm; the most important comes first.
  // Coaching tips come one at a time after a workout (summary sheet), not here.
  // After one is swiped away, the next waits a day instead of popping up at once.
  const paused = (data.dismissedUntil.get(homePauseKey) ?? 0) > now;
  const suggestions = useMemo(() => (paused ? [] : computeSuggestions(data).slice(0, 1)), [data, paused]);
  const days = useMemo(() => trainedDays(data), [data]);
  const recovery = useMemo(() => recoveryDays(data), [data]);
  const dayPrs = useMemo(() => recentPrs(data, 30), [data]);
  const goal = data.settings.weeklyGoal;
  const streak = weekStreak(days, goal);
  const thisWeek = weekStart(today());
  // Only the last workout; the History tab has the rest.
  const recent = data.workouts.filter((w) => w.date !== today()).slice(0, 1);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(thisWeek, i));
  const daysThisWeek = weekDays.filter((d) => days.has(d)).length;
  // Big muscles still recovering, and the one day when all of them are ready
  // again – the only day marked. Earlier days are partly recovered; tapping
  // them says which muscles still need time.
  const recovering = muscleRecovery(data, now).filter((r) => r.readyOn && majorMuscles.includes(r.muscle));
  const lastReady = recovering
    .map((r) => r.readyOn!)
    .sort()
    .at(-1);
  const readyDays = new Set(lastReady ? [lastReady] : []);
  // The row shows this week, and runs on into next week up to that day.
  const rowDays = [...weekDays];
  while (lastReady && rowDays.at(-1)! < lastReady) rowDays.push(addDays(rowDays.at(-1)!, 1));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  /** What a tapped day in the week row stands for. */
  const dayInfo = (d: string): string => {
    if (days.has(d)) {
      const w = data.workouts.filter((x) => x.date === d && x.exercises.some((e) => e.sets.some(hasValue)));
      const name =
        w.map((x) => data.templates.find((tpl) => tpl.id === x.templateId)?.name).find(Boolean) ??
        w
          .flatMap((x) => x.exercises.map((e) => exerciseName(getExercise(data, e.exerciseKey))))
          .slice(0, 2)
          .join(", ");
      const sets = w.reduce((n, x) => n + x.exercises.reduce((m, e) => m + e.sets.filter(hasValue).length, 0), 0);
      const prs = dayPrs.filter((p) => p.date === d).length;
      return [
        t(`Trainingstag – ${name}`, `Training day – ${name}`),
        `${sets} ${t("Sätze", "sets")}`,
        prs > 0 && `${prs} ${plural(prs, t("Bestwert", "record"), t("Bestwerte", "records"))}`,
      ]
        .filter(Boolean)
        .join(" · ");
    }
    if (recovery.has(d)) {
      const entries = data.workouts.filter((x) => x.date === d).flatMap((x) => x.exercises.filter((e) => e.sets.some(hasValue)));
      const names = [...new Set(entries.map((e) => exerciseName(getExercise(data, e.exerciseKey))))].join(", ");
      const minutes = Math.round(entries.reduce((n, e) => n + e.sets.reduce((m, s) => m + (s.duration ?? 0), 0), 0) / 60);
      return [t(`Aktive Erholung – ${names}`, `Active recovery – ${names}`), minutes > 0 && `${minutes} min`].filter(Boolean).join(" · ");
    }
    if (d < today()) return t("Ruhetag", "Rest day");
    if (d === today() && planned) return t(`Geplant – ${plannedName(planned)}`, `Planned – ${plannedName(planned)}`);
    if (d === today()) return t("Heute noch kein Training", "No training yet today");
    if (readyDays.has(d)) return t("Wieder fit – alle Muskeln erholt", "Ready again – all muscles recovered");
    const notYet = recovering.filter((r) => r.readyOn! > d).map((r) => muscleName(r.muscle, lang));
    if (notYet.length > 0 && notYet.length < recovering.length)
      return t(`Teilweise erholt – noch nicht: ${notYet.join(", ")}`, `Partly recovered – not yet: ${notYet.join(", ")}`);
    return t("Noch offen", "Not planned yet");
  };
  // Since this screen was last shown: days ticked off get stamped, a grown streak flickers.
  const seenDays = useLastSeen("home.week", weekDays.filter((d) => days.has(d)).join(","));
  const seenStreak = useLastSeen("home.streak", streak);
  const stamped = (d: string) => seenDays !== undefined && days.has(d) && !seenDays.split(",").includes(d);
  const streakGrew = seenStreak !== undefined && streak > seenStreak;
  // First week of a month: offer last month's review (once, dismissable).
  const lastMonth = previousMonth(today().slice(0, 7));
  const showReview =
    Number(today().slice(8)) <= 7 &&
    data.workouts.some((w) => w.date.startsWith(lastMonth)) &&
    (data.dismissedUntil.get(`review:${lastMonth}`) ?? 0) < now;

  const [planSheet, setPlanSheet] = useState(false);
  const startToday = () => open({ type: "workout", id: ensureTodayWorkout(data, actions).id });
  const planToday = () => open({ type: "workout", id: ensureTodayWorkout(data, actions, null, true).id });
  const plannedName = (w: NonNullable<typeof planned>) =>
    data.templates.find((x) => x.id === w.templateId)?.name ??
    (w.exercises
      .map((e) => exerciseName(getExercise(data, e.exerciseKey)))
      .slice(0, 2)
      .join(", ") ||
      t("noch leer", "still empty"));
  const startTemplate = (templateId: string) => {
    const template = data.templates.find((x) => x.id === templateId);
    if (!template) return;
    const workout = ensureTodayWorkout(data, actions, template.id);
    const already = new Set(workout.exercises.map((e) => e.exerciseKey));
    actions.addItems(
      workout,
      templateItems(data, template, workout.id).filter((i) => !already.has(i.exerciseKey)),
    );
    open({ type: "workout", id: workout.id });
  };

  return (
    <div className="screen">
      <header className="topbar">
        <div>
          <div className="logo">repylo</div>
          <div className="tagline">Every rep counts.</div>
        </div>
        <div
          className={`streak-badge ${streakGrew ? "grew" : ""}`}
          title={t("Wochen in Folge mit erreichtem Wochenziel", "Weeks in a row with your weekly goal reached")}
        >
          <Sticker name="flame" size={26} /> {streak}
        </div>
      </header>

      <DayCard />

      <section className="card hero">
        <div className="hero-top">
          <GoalRing done={daysThisWeek} goal={goal} />
          <div>
            <div className="hero-label">{t("Diese Woche", "This week")}</div>
            <div className="hero-value">
              {daysThisWeek}
              <small> / {goal}</small>
            </div>
            <div className="hero-label">
              {isDeloadWeek(data) && <strong>{t("Deload-Woche · ", "Deload week · ")}</strong>}
              {daysThisWeek >= goal
                ? t("Wochenziel geschafft!", "Weekly goal reached!")
                : t(
                    `Noch ${goal - daysThisWeek} ${goal - daysThisWeek === 1 ? "Trainingstag" : "Trainingstage"}`,
                    `${goal - daysThisWeek} more training ${goal - daysThisWeek === 1 ? "day" : "days"} to go`,
                  )}
            </div>
          </div>
        </div>
        <div className="week-dots" role="group" aria-label={t("Diese Woche", "This week")}>
          {rowDays.map((d) => (
            <button
              key={d}
              className={`week-dot ${days.has(d) ? "on" : recovery.has(d) ? "recovery" : ""} ${d === today() ? "today" : ""} ${stamped(d) ? "stamped" : ""} ${readyDays.has(d) ? "ready" : ""} ${d > weekDays.at(-1)! ? "next-week" : ""} ${selectedDay === d ? "selected" : ""}`}
              aria-pressed={selectedDay === d}
              aria-label={new Date(`${d}T12:00`).toLocaleDateString(lang, { weekday: "long" })}
              onClick={() => setSelectedDay(selectedDay === d ? null : d)}
              title={dayInfo(d)}
            >
              {new Date(`${d}T12:00`).toLocaleDateString(lang, { weekday: "narrow" })}
            </button>
          ))}
        </div>
        {selectedDay && (
          <p className="week-detail" aria-live="polite">
            <strong>{new Date(`${selectedDay}T12:00`).toLocaleDateString(lang, { weekday: "long" })}:</strong> {dayInfo(selectedDay)}
          </p>
        )}
        {planned ? (
          // Planned earlier, started now: look at the plan, or go.
          <>
            <p className="planned-line">
              <strong>{t("Geplant:", "Planned:")}</strong> {plannedName(planned)} · {planned.exercises.length}{" "}
              {plural(planned.exercises.length, t("Übung", "exercise"), t("Übungen", "exercises"))}
            </p>
            <div className="action-grid">
              <button className="button" onClick={() => open({ type: "workout", id: planned.id })}>
                <Icon name="pencil" /> {t("Plan bearbeiten", "Edit plan")}
              </button>
              <button className="button dark" onClick={startToday}>
                <Icon name="bolt" /> {t("Jetzt starten", "Start now")}
              </button>
            </div>
          </>
        ) : todays?.finishedAt != null ? (
          // Done for today: look at it, or start another one.
          <div className="action-grid">
            <button className="button" onClick={() => open({ type: "workout", id: todays.id })}>
              <Icon name="dumbbell" /> {t("Zum heutigen Training", "Today’s workout")}
            </button>
            <button className="button dark" onClick={startToday}>
              <Icon name="plus" /> {t("Weiteres Training", "Another workout")}
            </button>
          </div>
        ) : (
          <>
            <button className="button dark big full" onClick={startToday}>
              <Icon name={todays ? "dumbbell" : "bolt"} />
              {todays ? t("Heutiges Training fortsetzen", "Continue today’s workout") : t("Training starten", "Start workout")}
            </button>
            {!todays && (
              <button className="button full" onClick={planToday}>
                <Icon name="calendar" /> {t("Für später planen", "Plan for later")}
              </button>
            )}
          </>
        )}
      </section>

      {stale && (
        <section className="card">
          <div className="suggestion-head">
            <Sticker name="calendar" size={34} />
            <h3>
              {t(
                `Für ${formatDate(stale.date, lang, "long")} geplant, aber nicht gestartet`,
                `Planned for ${formatDate(stale.date, lang, "long")}, but not started`,
              )}
            </h3>
          </div>
          <p>
            {plannedName(stale)} · {t("zählt nicht, solange es nicht gestartet ist.", "doesn’t count until it’s started.")}
          </p>
          <div className="action-grid">
            <button className="button" onClick={() => actions.deleteWorkout(stale)}>
              <Icon name="trash" /> {t("Löschen", "Delete")}
            </button>
            {planned || todays?.finishedAt === null ? null : (
              <button className="button dark" onClick={() => actions.updateWorkout(stale.id, { date: today() })}>
                <Icon name="forward" /> {t("Auf heute", "Move to today")}
              </button>
            )}
          </div>
        </section>
      )}

      {data.templates.length === 0 && (data.dismissedUntil.get("plan-offer") ?? 0) < now && (
        <section className="card plan-offer">
          <div className="suggestion-head">
            <Sticker name="calendar" size={34} />
            <h3>{t("Soll ich dir einen Trainingsplan bauen?", "Shall I build you a training plan?")}</h3>
            <button
              className="icon-button small"
              onClick={() => actions.dismiss("plan-offer", 365)}
              aria-label={t("Ausblenden", "Dismiss")}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
          <p>
            {t(
              "Sag mir, wie oft und wo du trainierst – ich stelle passende Trainingstage zusammen.",
              "Tell me how often and where you train – I'll put together matching training days.",
            )}
          </p>
          <button className="button dark full" onClick={() => setPlanSheet(true)}>
            {t("Plan erstellen", "Create plan")}
          </button>
        </section>
      )}

      <InstallCard />
      <SupportCard trainedDays={days.size} />

      {showReview && (
        <section className="card review-teaser">
          <div className="suggestion-head">
            <Sticker name="party" size={34} />
            <h3>{t(`Dein ${monthName(lastMonth, lang)}-Rückblick ist da`, `Your ${monthName(lastMonth, lang)} review is ready`)}</h3>
            <button
              className="icon-button small"
              onClick={() => actions.dismiss(`review:${lastMonth}`, 40)}
              aria-label={t("Ausblenden", "Dismiss")}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
          <button className="button dark full" onClick={() => open({ type: "review", month: lastMonth })}>
            {t("Ansehen", "Show me")}
          </button>
        </section>
      )}

      {data.templates.length > 0 && (
        <section>
          <h2 className="section-title">{t("Schnellstart", "Quick start")}</h2>
          <div className="tiles">
            {data.templates.slice(0, 8).map((tpl, i) => (
              <button key={tpl.id} className="tile" onClick={() => startTemplate(tpl.id)}>
                <span className="tile-icon" style={{ background: tileColors[i % tileColors.length] }}>
                  {i + 1}
                </span>
                <span className="tile-label">{tpl.name}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {suggestions.length > 0 && (
        <section>
          <h2 className="section-title">{t("Vorschlag für dich", "Suggestion for you")}</h2>
          <div className="stack">
            {suggestions.map((s) => (
              <SuggestionCard key={s.key} suggestion={s} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="section-row">
          <h2 className="section-title">{t("Letztes Training", "Last workout")}</h2>
          {recent.length > 0 && (
            <button className="link" onClick={() => setTab("history")}>
              {t("Alle", "All")}
            </button>
          )}
        </div>
        {recent.length === 0 ? (
          <div className="card muted-card with-sticker">
            <Sticker name="muscle" size={34} /> {t("Noch keine Trainings. Leg los!", "No workouts yet. Let’s go!")}
          </div>
        ) : (
          <div className="stack">
            {recent.map((w) => (
              <button key={w.id} className="card list-card" onClick={() => open({ type: "workout", id: w.id })}>
                <span className="list-icon">
                  <Sticker name="dumbbell" size={30} />
                </span>
                <span className="list-main">
                  <strong>
                    {data.templates.find((x) => x.id === w.templateId)?.name ??
                      (w.exercises
                        .map((e) => exerciseName(getExercise(data, e.exerciseKey)))
                        .slice(0, 3)
                        .join(", ") ||
                        t("Leeres Training", "Empty workout"))}
                  </strong>
                  <small>
                    {formatDate(w.date, lang, "long")} · {w.exercises.length}{" "}
                    {plural(w.exercises.length, t("Übung", "exercise"), t("Übungen", "exercises"))}
                  </small>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
      {planSheet && <PlanSheet onClose={() => setPlanSheet(false)} />}
    </div>
  );
};

import { daysBetween, parseDay, today } from "../domain/dates";
import type { Equipment, Metric, Muscle, Pattern } from "../domain/exercises";
import type { Goal, Language } from "../domain/model";
import type { Style } from "../domain/switch";

const muscleNames: Record<Muscle, [de: string, en: string]> = {
  chest: ["Brust", "Chest"],
  lats: ["Latissimus", "Lats"],
  upperBack: ["Oberer Rücken", "Upper back"],
  lowerBack: ["Unterer Rücken", "Lower back"],
  shoulders: ["Schultern", "Shoulders"],
  rearDelts: ["Hintere Schulter", "Rear delts"],
  biceps: ["Bizeps", "Biceps"],
  triceps: ["Trizeps", "Triceps"],
  forearms: ["Unterarme", "Forearms"],
  abs: ["Bauch", "Abs"],
  quads: ["Quadrizeps", "Quads"],
  hamstrings: ["Beinbeuger", "Hamstrings"],
  glutes: ["Gesäß", "Glutes"],
  adductors: ["Adduktoren", "Adductors"],
  calves: ["Waden", "Calves"],
};
export const muscleName = (m: Muscle, lang: Language) => muscleNames[m][lang === "de" ? 0 : 1];

/** Picks the singular or plural word for a count. */
export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Muscle names that take a plural verb ("Waden kommen", "Calves need"). */
const pluralNames: Record<Language, ReadonlySet<Muscle>> = {
  de: new Set(["shoulders", "forearms", "hamstrings", "adductors", "calves"]),
  en: new Set(["lats", "shoulders", "rearDelts", "forearms", "abs", "quads", "hamstrings", "glutes", "adductors", "calves"]),
};
export const isPluralMuscle = (m: Muscle, lang: Language) => pluralNames[lang].has(m);

const goalNames: Record<Goal, [string, string]> = {
  strength: ["Kraft", "Strength"],
  hypertrophy: ["Muskelaufbau", "Hypertrophy"],
  endurance: ["Kraftausdauer", "Endurance"],
};
export const goalName = (g: Goal, lang: Language) => goalNames[g][lang === "de" ? 0 : 1];

/** Compact labels for segmented controls. */
const goalShortNames: Record<Goal, [string, string]> = {
  strength: ["Kraft", "Strength"],
  hypertrophy: ["Aufbau", "Muscle"],
  endurance: ["Ausdauer", "Endurance"],
};
export const goalShort = (g: Goal, lang: Language) => goalShortNames[g][lang === "de" ? 0 : 1];

/** What each goal is for and what it changes, for the goal picker. */
const goalInfos: Record<Goal, [string, string]> = {
  strength: [
    "Für maximale Kraft: schwere Gewichte, wenige Wiederholungen, lange Pausen. Muskeln wachsen dabei auch, aber jeder Satz ermüdet mehr.",
    "For maximal strength: heavy weights, few reps, long rests. Muscles grow too, but every set is more fatiguing.",
  ],
  hypertrophy: [
    "Für mehr Muskelmasse. Entscheidend ist weniger die Wiederholungszahl als dass jeder Satz nah ans Muskelversagen geht – ein bis drei Wiederholungen dürfen übrig bleiben.",
    "For more muscle. What matters most is not the rep count but taking each set close to failure – one to three reps left in the tank.",
  ],
  endurance: [
    "Für ausdauernde Muskeln und einen gelenkschonenden Einstieg: leichtere Gewichte, viele Wiederholungen, kurze Pausen. Nah ans Versagen trainiert, wachsen die Muskeln auch hier.",
    "For muscular endurance and an easy-on-the-joints start: lighter weights, many reps, short rests. Taken close to failure, muscles grow here too.",
  ],
};
export const goalInfo = (g: Goal, lang: Language) => goalInfos[g][lang === "de" ? 0 : 1];

const equipmentNames: Record<Equipment, [string, string]> = {
  barbell: ["Langhantel", "Barbell"],
  dumbbell: ["Kurzhantel", "Dumbbell"],
  kettlebell: ["Kettlebell", "Kettlebell"],
  machine: ["Maschine", "Machine"],
  egym: ["EGYM", "EGYM"],
  cable: ["Kabelzug", "Cable"],
  band: ["Band", "Band"],
  bodyweight: ["Körpergewicht", "Bodyweight"],
  cardio: ["Cardio", "Cardio"],
  other: ["Sonstiges", "Other"],
};
export const equipmentName = (e: Equipment, lang: Language) => equipmentNames[e][lang === "de" ? 0 : 1];

const metricNames: Record<Metric, [string, string]> = {
  weight: ["Gewicht × Wdh.", "Weight × reps"],
  bodyweight: ["Wdh. (+ Zusatzgewicht)", "Reps (+ added weight)"],
  time: ["Zeit", "Time"],
  cardio: ["Zeit + Strecke", "Time + distance"],
};
export const metricName = (m: Metric, lang: Language) => metricNames[m][lang === "de" ? 0 : 1];

const patternNames: Record<Pattern, [string, string]> = {
  push: ["Drücken", "Push"],
  pull: ["Ziehen", "Pull"],
  legs: ["Beine", "Legs"],
  core: ["Rumpf", "Core"],
  cardio: ["Cardio", "Cardio"],
  mobility: ["Mobility", "Mobility"],
};
export const patternName = (p: Pattern, lang: Language) => patternNames[p][lang === "de" ? 0 : 1];

export const formatTime = (time: number, lang: Language) => new Date(time).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });

/** "18:05–19:12", or just the start while there's no end. */
export const formatTimes = (times: { start: number; end: number | null }, lang: Language) =>
  times.end === null ? formatTime(times.start, lang) : `${formatTime(times.start, lang)}–${formatTime(times.end, lang)}`;

export const formatDate = (day: string, lang: Language, style: "long" | "short" = "short") =>
  parseDay(day).toLocaleDateString(
    lang,
    style === "long" ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" },
  );

/** When something happens again, relative to today: "morgen", "am Mittwoch", "am 24. Nov.". */
export const readyLabel = (day: string, lang: Language, from: string = today()): string => {
  const days = daysBetween(from, day);
  if (days <= 0) return lang === "de" ? "jetzt" : "now";
  if (days === 1) return lang === "de" ? "morgen" : "tomorrow";
  if (days < 7) {
    const weekday = parseDay(day).toLocaleDateString(lang, { weekday: "long" });
    return lang === "de" ? `am ${weekday}` : `on ${weekday}`;
  }
  return `${lang === "de" ? "am" : "on"} ${formatDate(day, lang)}`;
};

export const formatMonth = (day: string, lang: Language) => parseDay(day).toLocaleDateString(lang, { month: "long", year: "numeric" });

/** "2026-10" → "Oktober" / "October". */
export const monthName = (month: string, lang: Language) => parseDay(`${month}-15`).toLocaleDateString(lang, { month: "long" });

/** Name of a kind of equipment (see domain/switch). */
export const styleName = (style: Style, t: (de: string, en: string) => string): string =>
  style === "egym"
    ? "EGYM"
    : style === "machines"
      ? t("Maschinen", "Machines")
      : style === "bands"
        ? t("Bänder", "Bands")
        : style === "bodyweight"
          ? t("Körpergewicht", "Bodyweight")
          : t("Freie Gewichte", "Free weights");

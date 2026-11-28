/**
 * Other names gyms use for the same exercise, so the search finds "Latziehen"
 * or "Pec Deck" too, plus notes for look-alikes that are *not* the same.
 */
import type { Exercise } from "./exercises";

export const synonyms: Readonly<Record<string, readonly string[]>> = {
  machine_chest_press: ["Chest Press", "Brustdrücken Maschine", "Bankdrücken Maschine", "Brustpresse sitzend"],
  incline_machine_press: ["Schrägbank Maschine", "Schrägbankpresse", "Incline Chest Press", "Obere Brustpresse"],
  smith_bench_press: ["Bankdrücken Smith Machine", "Smith Bench"],
  pec_deck: ["Butterfly", "Fly-Maschine", "Pec Fly", "Brustmaschine Flys"],
  cable_fly: ["Cable Crossover", "Crossover", "Kabelzug Flys", "Kabel-Butterfly"],
  reverse_fly: ["Reverse Butterfly", "Reverse Pec Deck", "Hintere Schulter Maschine", "Rear Delt Maschine"],
  face_pull: ["Facepulls", "Gesichtszug"],
  lat_pulldown: ["Latziehen", "Lat-Zug", "Latissimuszug", "Pulldown"],
  assisted_pull_up: ["Klimmzugmaschine", "Gravitron", "Klimmzüge unterstützt"],
  straight_arm_pulldown: ["Überzüge am Kabel", "Pullover Kabel"],
  cable_row: ["Rudern sitzend", "Kabelrudern", "Seilzugrudern", "Low Row"],
  machine_row: ["Ruderzug", "Rudern Maschine", "Seated Row", "Rudermaschine Kraft"],
  upright_row: ["Aufrechtes Rudern", "Rudern aufrecht"],
  shrug: ["Schulterheben", "Trapez-Shrugs"],
  machine_shoulder_press: ["Schulterdrücken Maschine", "Shoulder Press", "Überkopfdrücken Maschine"],
  machine_lateral_raise: ["Seitheben Maschine", "Lateral Raise Maschine"],
  biceps_machine: ["Bizeps Maschine", "Bizepscurl Maschine", "Armbeuger", "Preacher Curl Maschine"],
  preacher_curl: ["Scott Curls", "Larry Scott", "Preacher Curl"],
  triceps_machine: ["Trizepsdrücken Maschine", "Armstrecker", "Triceps Extension Maschine"],
  triceps_pushdown: ["Trizepsdrücken", "Pushdown", "Trizeps am Seil", "Kabeldrücken"],
  overhead_triceps: ["French Press Kabel", "Overhead Extension"],
  machine_dips: ["Dip-Maschine", "Dipmaschine"],
  leg_press: ["Leg Press", "Beinstoßen", "Beinpresse 45°"],
  hack_squat: ["Hackenschmidt", "Hack Squat Maschine"],
  smith_squat: ["Kniebeuge Multipresse", "Smith Squat"],
  leg_extension: ["Beinstrecken", "Kniestrecker", "Quadrizeps-Maschine", "Leg Extension"],
  leg_curl_seated: ["Leg Curl", "Hamstring Curl", "Kniebeuger sitzend"],
  leg_curl_lying: ["Leg Curl liegend", "Kniebeuger liegend"],
  hip_abduction: ["Abduktoren", "Abduktion", "Hüftabduktion", "Beinspreizer"],
  hip_adduction: ["Adduktoren", "Adduktion", "Hüftadduktion", "Beinschließer"],
  hip_thrust: ["Hüftstrecken", "Glute Drive"],
  calf_raise_standing: ["Wadenheben", "Wadenmaschine stehend", "Calf Raise"],
  calf_raise_seated: ["Wadenmaschine sitzend", "Seated Calf Raise"],
  back_extension_machine: ["Rückentrainer", "Rückenstrecker Maschine", "Lower Back Maschine"],
  back_extension: ["Hyperextensions", "Rückenstrecken"],
  ab_machine: ["Bauchtrainer", "Bauchpresse", "Crunch-Maschine", "Ab Crunch"],
  squat: ["Kniebeugen", "Back Squat"],
  rdl: ["RDL", "Stiff-Leg Deadlift", "Kreuzheben mit gestreckten Beinen"],
};

/** Look-alikes that train something different, said where it helps to know. */
export const notTheSame: Readonly<Record<string, { de: string; en: string }>> = {
  incline_machine_press: {
    de: "Nicht dasselbe wie die Brustpresse: Du drückst schräg nach oben – mehr obere Brust und vordere Schulter.",
    en: "Not the same as the chest press: you push up at an angle – more upper chest and front shoulder.",
  },
  machine_chest_press: {
    de: "Nicht dasselbe wie die Schrägbank-Maschine: Du drückst waagerecht – die ganze Brust.",
    en: "Not the same as the incline machine: you push straight forward – the whole chest.",
  },
  pec_deck: {
    de: "Nicht dasselbe wie die Brustpresse: Die Arme bleiben fast gestreckt und schließen im Bogen – reine Brustarbeit, kein Trizeps.",
    en: "Not the same as the chest press: arms stay almost straight and close in an arc – chest only, no triceps.",
  },
  reverse_fly: {
    de: "Nicht dasselbe wie der Butterfly: gleiche Maschine, aber andersherum – trainiert die hintere Schulter.",
    en: "Not the same as the pec deck: same machine, the other way round – trains the rear shoulder.",
  },
  hip_abduction: {
    de: "Nicht dasselbe wie die Adduktoren-Maschine: Du drückst die Beine nach außen – Gesäß, nicht Innenschenkel.",
    en: "Not the same as the adductor machine: you push your legs out – glutes, not inner thighs.",
  },
  hip_adduction: {
    de: "Nicht dasselbe wie die Abduktoren-Maschine: Du drückst die Beine zusammen – Innenschenkel.",
    en: "Not the same as the abductor machine: you squeeze your legs together – inner thighs.",
  },
  leg_extension: {
    de: "Nicht dasselbe wie der Beinbeuger: Du streckst das Knie – Vorderseite (Quadrizeps).",
    en: "Not the same as the leg curl: you straighten the knee – front of the thigh (quads).",
  },
  leg_curl_seated: {
    de: "Nicht dasselbe wie der Beinstrecker: Du beugst das Knie – Rückseite (Beinbeuger).",
    en: "Not the same as the leg extension: you bend the knee – back of the thigh (hamstrings).",
  },
};

/** Lowercase, without spaces, hyphens and the like: "Lat-Zug" matches "latzug". */
const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Does the search `query` match the exercise? Returns the matching synonym
 * when only a synonym matched (to show it), true for a name match, false otherwise.
 */
export const matchExercise = (e: Exercise, query: string): string | boolean => {
  const q = normalize(query);
  if (!q) return true;
  if (normalize(e.name.de).includes(q) || normalize(e.name.en).includes(q)) return true;
  return synonyms[e.key]?.find((s) => normalize(s).includes(q)) ?? false;
};

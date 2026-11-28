/**
 * One side or both? Many machines can be used one leg or arm at a time
 * (leg extension, leg curl, biceps machine, cable work, …), and the weight
 * logged then is about half. Nothing in a set says which it was, so this
 * guesses from the numbers: a session at roughly half the strength of its
 * neighbours was one-sided. For comparisons (linked charts, starting weights
 * on another machine, sudden jumps) such a session counts double; the logged
 * values themselves stay untouched.
 */
import type { Session } from "./stats";

/** Exercises that can be done one-sided as well as two-sided, logged per side. */
export const eitherSide: ReadonlySet<string> = new Set([
  "leg_extension",
  "egym_leg_extension",
  "leg_curl_seated",
  "leg_curl_lying",
  "egym_leg_curl",
  "leg_press",
  "egym_leg_press",
  "calf_raise_standing",
  "leg_press_calf_raise",
  "biceps_machine",
  "preacher_curl",
  "egym_biceps",
  "triceps_machine",
  "egym_triceps",
  "cable_curl",
  "triceps_pushdown",
  "overhead_triceps",
  "cable_lateral_raise",
  "cable_fly",
  "crossover_machine",
  "lat_pulldown",
  "cable_row",
  "machine_row",
  "machine_chest_press",
  "machine_shoulder_press",
]);

/** A session's 1RM relative to its neighbours that reads as "one side of two". */
const half = (ratio: number) => ratio >= 0.35 && ratio <= 0.65;
const double = (ratio: number) => ratio >= 1.55 && ratio <= 2.6;

/**
 * Per session (oldest first): 2 when it was probably one-sided, else 1.
 * A session must be about half (or double) of *both* its direct neighbours:
 * a real switch to one leg stands out against both, while a jump in
 * progress (5 → 10 kg on a new program) stays up afterwards and doesn't.
 * When some sessions are clearly double their neighbours, the rest were the
 * one-sided ones.
 */
export const sideFactors = (key: string, sessions: readonly Session[]): number[] => {
  const ones = sessions.map(() => 1);
  if (!eitherSide.has(key) || sessions.length < 3) return ones;
  const against = (i: number, test: (ratio: number) => boolean) => {
    const v = sessions[i]!.bestE1rm;
    const neighbours = [sessions[i - 1], sessions[i + 1]].filter((x) => x && x.bestE1rm > 0).map((x) => x!.bestE1rm);
    return v > 0 && neighbours.length > 0 && neighbours.every((n) => test(v / n));
  };
  const lows = sessions.map((_, i) => against(i, half));
  const highs = sessions.map((_, i) => against(i, double));
  const highCount = highs.filter(Boolean).length;
  // Mostly one-sided with a few two-sided sessions: the others count double.
  if (highCount > 0 && highCount < sessions.length / 2 && !lows.some(Boolean)) return highs.map((h) => (h ? 1 : 2));
  return lows.map((l) => (l ? 2 : 1));
};

/** 1RM per session, comparable across one- and two-sided sessions. */
export const comparableE1rms = (key: string, sessions: readonly Session[]): number[] => {
  const factors = sideFactors(key, sessions);
  return sessions.map((s, i) => s.bestE1rm * factors[i]!);
};

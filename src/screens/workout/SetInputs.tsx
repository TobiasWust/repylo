import { useEffect, useRef, useState } from "react";
import { formatDuration, parseDuration } from "../../domain/units";

export const DurationField = ({
  value,
  onCommit,
  label,
  minutes = false,
}: {
  value: number | null;
  onCommit: (v: number | null) => void;
  label: string;
  /** A bare number means minutes (cardio, stretching), not seconds. */
  minutes?: boolean;
}) => {
  const [text, setText] = useState(value == null ? "" : formatDuration(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value == null ? "" : formatDuration(value));
  }, [value]);
  return (
    <input
      className="num-input wide"
      inputMode="numeric"
      aria-label={label}
      placeholder={minutes ? "min" : "m:ss"}
      value={text}
      onFocus={(e) => {
        focused.current = true;
        e.target.select();
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        focused.current = false;
        const parsed = text.trim() === "" ? null : parseDuration(text, minutes);
        if (parsed === undefined || (text.trim() !== "" && parsed === null)) return setText(value == null ? "" : formatDuration(value));
        if (parsed !== value) onCommit(parsed);
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
};

/**
 * Big −/+ buttons around a field: easier than the keyboard with sweaty hands.
 * They're left out of the tab order so Tab jumps from field to field on a
 * computer, where typing is faster anyway.
 */
export const Stepper = ({ label, onStep, children }: { label: string; onStep: (direction: -1 | 1) => void; children: React.ReactNode }) => (
  <span className="stepper">
    <button className="step" tabIndex={-1} onClick={() => onStep(-1)} aria-label={`${label} −`}>
      −
    </button>
    {children}
    <button className="step" tabIndex={-1} onClick={() => onStep(1)} aria-label={`${label} +`}>
      +
    </button>
  </span>
);

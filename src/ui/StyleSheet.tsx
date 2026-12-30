import { planSwaps, styles, type Style } from "../domain/switch";
import { Sheet } from "./components";
import { useApp } from "./context";
import { plural, styleName } from "./text";

/** Pick which kind of equipment to switch exercises to; shows how many would change. */
export const StyleSheet = ({
  title,
  keys,
  kept,
  hint,
  onPick,
  onClose,
}: {
  title: string;
  keys: readonly string[];
  /** Exercises that stay whatever is picked (already started). */
  kept?: readonly string[];
  hint: string;
  onPick: (style: Style) => void;
  onClose: () => void;
}) => {
  const { t, data } = useApp();
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="hint">{hint}</p>
      <div className="stack tight">
        {styles.map((style) => {
          const count = planSwaps(data, keys, style, kept).filter(Boolean).length;
          return (
            <button key={style} className="button full" disabled={count === 0} onClick={() => onPick(style)}>
              {styleName(style, t)}
              <small>
                {" "}
                ·{" "}
                {count === 0
                  ? t("nichts zu tauschen", "nothing to swap")
                  : `${count} ${plural(count, t("Übung", "exercise"), t("Übungen", "exercises"))}`}
              </small>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
};

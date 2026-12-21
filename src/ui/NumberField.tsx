import { useState } from "react";
import { parseNumber, round1 } from "../engine/format";
import { currentFmt, useFmt } from "../i18n/format";

/** Number as shown to the user: decimal separator of the current language, no grouping, at most one decimal place. */
export const formatNumber = (v: number): string => currentFmt().num(v);

export type Commit = { ok: true; value: number | null } | { ok: false };

/** What a field's text means for the state: a valid number (>= min, rounded to 0.1), null (allowed empty) or nothing. */
export function commitText(text: string, min: number, allowEmpty: boolean): Commit {
  const n = parseNumber(text);
  if (n === null) return allowEmpty ? { ok: true, value: null } : { ok: false };
  if (!Number.isFinite(n)) return { ok: false };
  const v = round1(n) || 0; // `|| 0` turns -0 into 0
  return v >= min ? { ok: true, value: v } : { ok: false };
}

interface Props {
  value: number | null;
  onChange(v: number | null): void;
  unit: string;
  min?: number;
  allowEmpty?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}

/** Keeps its own text while focused; only a valid number (or null when allowed) reaches `onChange`. */
export function NumberField({ value, onChange, unit, min = 0, allowEmpty = false, invalid = false, disabled = false,
  ariaLabel }: Props) {
  const fmt = useFmt("PLN").num;
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const shown = focused ? text : value === null ? "" : fmt(value);
  const bad = !focused ? false : !commitText(text, min, allowEmpty).ok;
  return (
    <span className={"in" + (invalid || bad ? " invalid" : "")}>
      <input
        value={shown}
        inputMode="decimal"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={invalid || bad || undefined}
        onFocus={() => { setText(value === null ? "" : fmt(value)); setFocused(true); }}
        onBlur={() => setFocused(false)}
        onChange={e => {
          setText(e.target.value);
          setFocused(true); // input without a focus event (autofill, IME) still keeps its own text
          const c = commitText(e.target.value, min, allowEmpty);
          if (c.ok) onChange(c.value);
        }}
      />
      <span className="u">{unit}</span>
    </span>
  );
}

import { useLayoutEffect, useRef } from "react";
import type { RuleId, RuleState, Surface } from "../engine/types";
import type { Action } from "../state/reducer";
import { HelpButton } from "./help/HelpContext";

export const RULE_LABELS: Record<RuleId, string> = {
  doorWall: "Zacznij od ściany z drzwiami wejściowymi",
  noNarrow: "Unikaj wąskich pasków (< ⅓ płytki)",
  viewAxis: "Wyśrodkuj na osi widoku od drzwi",
  wallsMatchFloor: "Pionowe fugi ścian w linii z fugami podłogi",
};

export const APPLIED_TEXT: Record<RuleId, string> = {
  doorWall: "od ściany z drzwiami",
  noNarrow: "bez wąskich pasków",
  viewAxis: "na osi widoku",
  wallsMatchFloor: "fugi w linii z podłogą",
};

interface Props {
  surface: Surface;
  rules: RuleState[];
  /** The pattern is Prosto; the rules do not apply to other patterns. */
  straight: boolean;
  hasDoor: boolean;
  /** Wall and floor tile pitch differ, so wall joints can only partly line up with floor joints. */
  pitchDiffers?: boolean;
  applied: RuleId[];
  dispatch(a: Action): void;
}

/** Ordered, tickable layout rules for one surface; the order is the priority. */
export function LayoutOptions({ surface, rules, straight, hasDoor, pitchDiffers, applied, dispatch }: Props) {
  const inEffect = rules.filter(r => applied.includes(r.id));
  const root = useRef<HTMLDetailsElement>(null);
  const lastMove = useRef<{ id: RuleId; dir: -1 | 1 } | null>(null);
  // A moved row is re-keyed and an edge arrow becomes disabled; both drop keyboard focus, so put it back.
  useLayoutEffect(() => {
    const m = lastMove.current;
    if (!m || !root.current) return;
    lastMove.current = null;
    const pick = (dir: number) => root.current!.querySelector<HTMLButtonElement>(`button[data-rule="${m.id}"][data-dir="${dir}"]`);
    const same = pick(m.dir);
    (same && !same.disabled ? same : pick(-m.dir))?.focus();
  }, [rules]);
  const move = (id: RuleId, dir: -1 | 1) => { lastMove.current = { id, dir }; dispatch({ type: "moveRule", surface, id, dir }); };
  return (
    <details className="layout-options" open ref={root}>
      <summary>Opcje układania<HelpButton section="options" label="Pomoc: opcje układania" /></summary>
      {!straight && <p className="hint">Dotyczy układu Prosto</p>}
      <ul className="rules">
        {rules.map((r, i) => (
          <li key={r.id}>
            <span className="arrows">
              <button type="button" disabled={!straight || i === 0} aria-label={`Przesuń wyżej: ${RULE_LABELS[r.id]}`}
                data-rule={r.id} data-dir={-1} onClick={() => move(r.id, -1)}>▲</button>
              <button type="button" disabled={!straight || i === rules.length - 1} aria-label={`Przesuń niżej: ${RULE_LABELS[r.id]}`}
                data-rule={r.id} data-dir={1} onClick={() => move(r.id, 1)}>▼</button>
            </span>
            <label className="toggle"><input type="checkbox" checked={r.on} disabled={!straight}
              onChange={e => dispatch({ type: "setRule", surface, id: r.id, on: e.target.checked })} /> {RULE_LABELS[r.id]}</label>
          </li>
        ))}
      </ul>
      {inEffect.length > 0 && <p className="hint">Zastosowano: {inEffect.map(r => APPLIED_TEXT[r.id]).join(", ")}</p>}
      {surface === "floor" && !hasDoor && <p className="hint">Brak drzwi — zasady o drzwiach pominięte.</p>}
      {surface === "wall" && pitchDiffers && <p className="hint">Pełne wyrównanie tylko przy tej samej płytce i fudze na ścianach i podłodze.</p>}
      {surface === "floor" && <p className="hint">Jeśli w korytarzu jest ta sama płytka, ustaw start tak, by fugi przechodziły przez próg.</p>}
    </details>
  );
}

import type { TFunction } from "i18next";
import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { RuleId, RuleState, Surface } from "../engine/types";
import type { Action } from "../state/reducer";
import { HelpButton } from "./help/HelpContext";

/** Label of a layout rule in the current language (also used by the help article). */
export const ruleLabel = (t: TFunction, id: RuleId): string => t(`rules.${id}`);

const APPLIED_KEYS: Record<RuleId, string> = {
  doorWall: "rules.appliedDoorWall",
  noNarrow: "rules.appliedNoNarrow",
  viewAxis: "rules.appliedViewAxis",
  wallsMatchFloor: "rules.appliedWallsMatchFloor",
};

interface Props {
  surface: Surface;
  rules: RuleState[];
  /** The pattern is straight; the rules do not apply to other patterns. */
  straight: boolean;
  hasDoor: boolean;
  /** Wall and floor tile pitch differ, so wall joints can only partly line up with floor joints. */
  pitchDiffers?: boolean;
  applied: RuleId[];
  dispatch(a: Action): void;
}

/** Ordered, tickable layout rules for one surface; the order is the priority. */
export function LayoutOptions({ surface, rules, straight, hasDoor, pitchDiffers, applied, dispatch }: Props) {
  const { t } = useTranslation();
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
      <summary>{t("rules.title")}<HelpButton section="options" label={t("rules.helpLabel")} /></summary>
      {!straight && <p className="hint">{t("tiles.onlyStraight")}</p>}
      <ul className="rules">
        {rules.map((r, i) => (
          <li key={r.id}>
            <span className="arrows">
              <button type="button" disabled={!straight || i === 0} aria-label={t("rules.moveUp", { rule: ruleLabel(t, r.id) })}
                data-rule={r.id} data-dir={-1} onClick={() => move(r.id, -1)}>▲</button>
              <button type="button" disabled={!straight || i === rules.length - 1} aria-label={t("rules.moveDown", { rule: ruleLabel(t, r.id) })}
                data-rule={r.id} data-dir={1} onClick={() => move(r.id, 1)}>▼</button>
            </span>
            <label className="toggle"><input type="checkbox" checked={r.on} disabled={!straight}
              onChange={e => dispatch({ type: "setRule", surface, id: r.id, on: e.target.checked })} /> {ruleLabel(t, r.id)}</label>
          </li>
        ))}
      </ul>
      {inEffect.length > 0 && <p className="hint">{t("rules.applied", { list: inEffect.map(r => t(APPLIED_KEYS[r.id])).join(", ") })}</p>}
      {surface === "floor" && !hasDoor && <p className="hint">{t("rules.noDoor")}</p>}
      {surface === "wall" && pitchDiffers && <p className="hint">{t("rules.pitch")}</p>}
      {surface === "floor" && <p className="hint">{t("rules.floorThreshold")}</p>}
    </details>
  );
}

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFmt } from "../i18n/format";
import type { Pattern, Project, Surface, TileSettings } from "../engine/types";
import type { Issue } from "../engine/validate";
import type { Action } from "../state/reducer";
import type { Layout } from "../engine/results";
import { appliedRules } from "../engine/results";
import { pickEntryDoor } from "../engine/entry";
import { tileDims } from "../engine/layout";
import { msgId } from "../engine/msg";
import { LayoutOptions } from "./LayoutOptions";
import { LookFields } from "./LookFields";
import { NumberField } from "./NumberField";
import { glueHint, packNote, wasteHint } from "./resultText";

/** The wallsMatchFloor rule is on, the floor is straight, and the wall pitch differs from the floor pitch on either axis. */
function pitchDiffers(p: Project): boolean {
  if (!p.layoutRules.wall.some(r => r.id === "wallsMatchFloor" && r.on) || p.floorTiles.pattern !== "straight") return false;
  const wl = tileDims(p.wallTiles), fl = tileDims(p.floorTiles);
  const wp = wl.w + wl.g;
  return Math.abs(wp - (fl.w + fl.g)) > 1e-9 || Math.abs(wp - (fl.h + fl.g)) > 1e-9;
}

function HerringboneSwatch() {
  const L = 16, W = 8, g = 1;
  const rects = [];
  for (let k = -6; k < 12; k++) for (let j = -2; j < 6; j++) {
    const x = k * W, y = -k * W + j * (L + W);
    rects.push(
      <rect key={`${k}:${j}:h`} x={x + 20} y={y + 30} width={L - g} height={W - g} transform={`translate(${k * W} 0)`} />,
      <rect key={`${k}:${j}:v`} x={x + 20 + L} y={y + 30 - L + W} width={W - g} height={L - g} transform={`translate(${k * W} 0)`} />,
    );
  }
  return <svg viewBox="0 0 90 40" aria-hidden="true"><rect width="90" height="40" fill="#CDD2D1" /><g fill="#fff">{rects}</g></svg>;
}

const PATTERNS: { id: Pattern; labelKey: string; swatch: ReactNode }[] = [
  { id: "straight", labelKey: "tiles.patternStraight", swatch: (
    <svg viewBox="0 0 90 40" aria-hidden="true"><rect width="90" height="40" fill="#CDD2D1" /><g fill="#fff">
      {[1, 16, 31].flatMap(y => [1, 31, 61].map(x => <rect key={`${x}:${y}`} x={x} y={y} width="28" height="13" />))}
    </g></svg>) },
  { id: "diamond", labelKey: "tiles.patternDiamond", swatch: (
    <svg viewBox="0 0 90 40" aria-hidden="true"><rect width="90" height="40" fill="#CDD2D1" />
      <g fill="#fff" transform="rotate(45 45 20)">
        {[-20, 0, 20, 40].flatMap(y => [5, 25, 45, 65].map(x => <rect key={`${x}:${y}`} x={x} y={y} width="18" height="18" />))}
      </g></svg>) },
  { id: "herringbone", labelKey: "tiles.patternHerringbone", swatch: <HerringboneSwatch /> },
];

interface Props { project: Project; issues: Issue[]; layout: Layout; surface: Surface; dispatch(a: Action): void }

/** Tile size, layout, waste, price, glue and grout, and the look of one surface (all walls share one set). */
export function TilesFields({ project, issues, layout, surface, dispatch }: Props) {
  const { t: tr } = useTranslation();
  const f = useFmt(project.currency);
  const t: TileSettings = surface === "wall" ? project.wallTiles : project.floorTiles;
  const mine = issues.filter(i => i.scope === "tiles" && i.surface === surface);
  const bad = (field: string) => mine.some(i => i.field === field);
  const square = t.a === t.b;
  const setTiles = (patch: Partial<Omit<TileSettings, "chem" | "look">>) => dispatch({ type: "setTiles", surface, patch });
  const setChem = (patch: Partial<TileSettings["chem"]>) => dispatch({ type: "setChem", surface, patch });
  // Each field commits only a valid number; `null` (empty) is accepted only where the setting is optional.
  const num = (key: "a" | "b" | "grout" | "wastePct" | "breakagePct" | "cutMargin") => (v: number | null) => { if (v !== null) setTiles({ [key]: v }); };
  const chemNum = (key: "thickness" | "gluePerM2" | "bagKg" | "packKg") => (v: number | null) => { if (v !== null) setChem({ [key]: v }); };
  const note = packNote(tr, f, t);
  return (
    <>
      <div className="patterns" role="group" aria-label={tr("tiles.patternGroup")}>
        {PATTERNS.map(p => {
          const off = p.id === "herringbone" && square;
          return (
            <button key={p.id} type="button" className="pattern" aria-pressed={t.pattern === p.id} disabled={off}
              title={off ? tr("tiles.herringboneNeedsRect") : undefined} onClick={() => setTiles({ pattern: p.id })}>
              {p.swatch}{tr(p.labelKey)}
            </button>
          );
        })}
      </div>
      {mine.map(i => <p key={msgId(i.msg) + (i.field ?? "")} className="warn">{tr(i.msg.key, i.msg.params ?? {})}</p>)}
      <div className="grid3">
        <label className="f">{tr("tiles.width")}
          <NumberField value={t.a} unit="cm" min={0.1} invalid={bad("a")} onChange={num("a")} /></label>
        <label className="f">{tr("tiles.height")}
          <NumberField value={t.b} unit="cm" min={0.1} invalid={bad("b")} onChange={num("b")} /></label>
        <label className="f">{tr("tiles.grout")}
          <NumberField value={t.grout} unit="mm" min={0} invalid={bad("grout")} onChange={num("grout")} /></label>
        <label className="f">{tr("tiles.startLabel")}
          <span className="in"><select value={t.start} onChange={e => setTiles({ start: e.target.value as "center" | "corner" })}>
            <option value="center">{tr("tiles.startCenter")}</option><option value="corner">{tr("tiles.startCorner")}</option></select></span></label>
        {surface === "wall" && <label className="f">{tr("tiles.startV")}
          <span className="in"><select value={t.startV ?? "floor"} disabled={t.pattern !== "straight"}
            onChange={e => setTiles({ startV: e.target.value as "floor" | "top" })}>
            <option value="floor">{tr("tiles.startFloor")}</option><option value="top">{tr("tiles.startTop")}</option></select></span></label>}
        <label className="f">{tr("tiles.rotation")}
          <span className="in"><select value={t.rotation} onChange={e => setTiles({ rotation: Number(e.target.value) as 0 | 90 })}>
            <option value={0}>{tr("tiles.rotVertical")}</option><option value={90}>{tr("tiles.rotHorizontal")}</option></select></span></label>
      </div>
      {surface === "wall" && t.pattern !== "straight" && <p className="hint">{tr("tiles.onlyStraight")}</p>}
      {t.pattern === "straight" && project.layoutRules[surface === "wall" ? "wall" : "floor"].some(r => r.on) &&
        <p className="hint">{tr("tiles.startFallback", { start: tr(t.start === "center" ? "tiles.startCenter" : "tiles.startCorner") })}</p>}
      <LayoutOptions surface={surface} rules={project.layoutRules[surface === "wall" ? "wall" : "floor"]}
        straight={t.pattern === "straight"} hasDoor={pickEntryDoor(project) !== null} pitchDiffers={pitchDiffers(project)}
        applied={appliedRules(layout, surface)} dispatch={dispatch} />
      <p className="hint">{tr("tiles.packSpec")}</p>
      {note && <p className="hint">{note}</p>}
      <div className="grid2" style={{ marginTop: 8 }}>
        <label className="f">{tr("tiles.waste")}
          <NumberField value={t.wastePct} unit="%" min={0} invalid={bad("wastePct")} onChange={num("wastePct")} /></label>
        <label className="f">{tr("tiles.breakage")}
          <NumberField value={t.breakagePct} unit="%" min={0} invalid={bad("breakagePct")} onChange={num("breakagePct")} /></label>
        {t.pattern === "straight" && <label className="f">{tr("tiles.cutMargin")}
          <NumberField value={t.cutMargin} unit="cm" min={0} invalid={bad("cutMargin")} onChange={num("cutMargin")} /></label>}
        <label className="f">{tr("tiles.perPack")}
          <NumberField value={t.perPack} unit={tr("tiles.pcsUnit")} min={1} allowEmpty invalid={bad("perPack")}
            onChange={v => setTiles({ perPack: v === null ? null : Math.round(v) })} /></label>
      </div>
      <p className="hint">{wasteHint(tr, t.pattern)}</p>
      {t.pattern === "straight" && <p className="hint">{tr("tiles.cutHint")}</p>}
      <div className="grid2" style={{ marginTop: 8 }}>
        <label className="f">{tr("tiles.price")}
          <NumberField value={t.pricePerM2} unit={`${f.symbol}${tr("units.perM2")}`} min={0} allowEmpty onChange={v => setTiles({ pricePerM2: v })} /></label>
      </div>
      <p className="hint">{tr("tiles.priceHint", { view: tr("stage.tabCost") })}</p>

      <div className="chem">
        <label className="toggle"><input type="checkbox" checked={t.chem.on}
          onChange={e => setChem({ on: e.target.checked })} /> {tr("tiles.chemOn")}</label>
        {t.chem.on && (
          <>
            <div className="grid2">
              <label className="f">{tr("tiles.thickness")}
                <NumberField value={t.chem.thickness} unit="mm" min={0.1} invalid={bad("thickness")} onChange={chemNum("thickness")} /></label>
              <label className="f">{tr("tiles.gluePerM2")}
                <NumberField value={t.chem.gluePerM2} unit="kg/m²" min={0.1} invalid={bad("gluePerM2")} onChange={chemNum("gluePerM2")} /></label>
              <label className="f">{tr("tiles.bagKg")}
                <NumberField value={t.chem.bagKg} unit="kg" min={0.1} invalid={bad("bagKg")} onChange={chemNum("bagKg")} /></label>
              <label className="f">{tr("tiles.bagPrice")}
                <NumberField value={t.chem.bagPrice} unit={f.symbol} min={0} allowEmpty onChange={v => setChem({ bagPrice: v })} /></label>
              <label className="f">{tr("tiles.packKg")}
                <NumberField value={t.chem.packKg} unit="kg" min={0.1} invalid={bad("packKg")} onChange={chemNum("packKg")} /></label>
              <label className="f">{tr("tiles.packPrice")}
                <NumberField value={t.chem.packPrice} unit={f.symbol} min={0} allowEmpty onChange={v => setChem({ packPrice: v })} /></label>
            </div>
            <p className="hint">{glueHint(tr, f, t.a, t.b)}</p>
          </>
        )}
      </div>

      <LookFields surface={surface} project={project} dispatch={dispatch} />
    </>
  );
}

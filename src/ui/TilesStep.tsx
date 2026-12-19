import { useState, type ReactNode } from "react";
import type { Pattern, Project, Surface, TileSettings } from "../engine/types";
import type { Issue } from "../engine/validate";
import type { Action } from "../state/reducer";
import type { Layout } from "../engine/results";
import { appliedRules } from "../engine/results";
import { pickEntryDoor } from "../engine/entry";
import { tileDims } from "../engine/layout";
import { LayoutOptions } from "./LayoutOptions";
import { LookFields } from "./LookFields";
import { NumberField } from "./NumberField";
import { Step, type StepFold } from "./Step";
import { glueHint, packNote, wasteHint } from "./resultText";

/** The wallsMatchFloor rule is on, the floor is Prosto, and the wall pitch differs from the floor pitch on either axis. */
function pitchDiffers(p: Project): boolean {
  if (!p.layoutRules.wall.some(r => r.id === "wallsMatchFloor" && r.on) || p.floorTiles.pattern !== "straight") return false;
  const wl = tileDims(p.wallTiles), fl = tileDims(p.floorTiles);
  const wp = wl.w + wl.g;
  return Math.abs(wp - (fl.w + fl.g)) > 1e-9 || Math.abs(wp - (fl.h + fl.g)) > 1e-9;
}

const NO_RECT = "Jodełka wymaga płytki prostokątnej";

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

const PATTERNS: { id: Pattern; label: string; swatch: ReactNode }[] = [
  { id: "straight", label: "Prosto", swatch: (
    <svg viewBox="0 0 90 40" aria-hidden="true"><rect width="90" height="40" fill="#CDD2D1" /><g fill="#fff">
      {[1, 16, 31].flatMap(y => [1, 31, 61].map(x => <rect key={`${x}:${y}`} x={x} y={y} width="28" height="13" />))}
    </g></svg>) },
  { id: "diamond", label: "Karo", swatch: (
    <svg viewBox="0 0 90 40" aria-hidden="true"><rect width="90" height="40" fill="#CDD2D1" />
      <g fill="#fff" transform="rotate(45 45 20)">
        {[-20, 0, 20, 40].flatMap(y => [5, 25, 45, 65].map(x => <rect key={`${x}:${y}`} x={x} y={y} width="18" height="18" />))}
      </g></svg>) },
  { id: "herringbone", label: "Jodełka", swatch: <HerringboneSwatch /> },
];

interface Props extends StepFold { project: Project; issues: Issue[]; layout: Layout; dispatch(a: Action): void }

/** Collapsed header line: the wall tile size. */
export function tilesSummary({ wallTiles }: Project): string {
  return `${wallTiles.a}×${wallTiles.b} cm`;
}

/** Step 3: tile size, layout, waste, price, glue and grout, and the look; all for the selected surface. */
export function TilesStep({ project, issues, layout, dispatch, open, onToggle }: Props) {
  const [surface, setSurface] = useState<Surface>("wall");
  const t: TileSettings = surface === "wall" ? project.wallTiles : project.floorTiles;
  const mine = issues.filter(i => i.scope === "tiles" && i.surface === surface);
  const bad = (field: string) => mine.some(i => i.field === field);
  const square = t.a === t.b;
  const setTiles = (patch: Partial<Omit<TileSettings, "chem" | "look">>) => dispatch({ type: "setTiles", surface, patch });
  const setChem = (patch: Partial<TileSettings["chem"]>) => dispatch({ type: "setChem", surface, patch });
  // Each field commits only a valid number; `null` (empty) is accepted only where the setting is optional.
  const num = (key: "a" | "b" | "grout" | "wastePct" | "breakagePct" | "cutMargin") => (v: number | null) => { if (v !== null) setTiles({ [key]: v }); };
  const chemNum = (key: "thickness" | "gluePerM2" | "bagKg" | "packKg") => (v: number | null) => { if (v !== null) setChem({ [key]: v }); };
  const note = packNote(t);
  return (
    <Step n={3} title="Płytki" summary={tilesSummary(project)} open={open} onToggle={onToggle}>
      <div className="seg full" role="group" aria-label="Powierzchnia">
        <button type="button" aria-pressed={surface === "wall"} onClick={() => setSurface("wall")}>Ściany</button>
        <button type="button" aria-pressed={surface === "floor"} onClick={() => setSurface("floor")}>Podłoga</button>
      </div>
      <div className="patterns" role="group" aria-label="Układ">
        {PATTERNS.map(p => {
          const off = p.id === "herringbone" && square;
          return (
            <button key={p.id} type="button" className="pattern" aria-pressed={t.pattern === p.id} disabled={off}
              title={off ? NO_RECT : undefined} onClick={() => setTiles({ pattern: p.id })}>
              {p.swatch}{p.label}
            </button>
          );
        })}
      </div>
      {mine.map(i => <p key={i.message + (i.field ?? "")} className="warn">{i.message}</p>)}
      <div className="grid3">
        <label className="f">Szerokość
          <NumberField value={t.a} unit="cm" min={0.1} invalid={bad("a")} onChange={num("a")} /></label>
        <label className="f">Wysokość
          <NumberField value={t.b} unit="cm" min={0.1} invalid={bad("b")} onChange={num("b")} /></label>
        <label className="f">Fuga
          <NumberField value={t.grout} unit="mm" min={0} invalid={bad("grout")} onChange={num("grout")} /></label>
        <label className="f">Start
          <span className="in"><select value={t.start} onChange={e => setTiles({ start: e.target.value as "center" | "corner" })}>
            <option value="center">od środka</option><option value="corner">od lewego narożnika</option></select></span></label>
        {surface === "wall" && <label className="f">Start w pionie
          <span className="in"><select value={t.startV ?? "floor"} disabled={t.pattern !== "straight"}
            onChange={e => setTiles({ startV: e.target.value as "floor" | "top" })}>
            <option value="floor">od podłogi</option><option value="top">od góry</option></select></span></label>}
        <label className="f">Obrót
          <span className="in"><select value={t.rotation} onChange={e => setTiles({ rotation: Number(e.target.value) as 0 | 90 })}>
            <option value={0}>pionowo</option><option value={90}>poziomo</option></select></span></label>
        <label className="f">Szt. w paczce
          <NumberField value={t.perPack} unit="szt" min={1} allowEmpty invalid={bad("perPack")}
            onChange={v => setTiles({ perPack: v === null ? null : Math.round(v) })} /></label>
      </div>
      {surface === "wall" && t.pattern !== "straight" && <p className="hint">Dotyczy układu Prosto</p>}
      {t.pattern === "straight" && project.layoutRules[surface === "wall" ? "wall" : "floor"].some(r => r.on) &&
        <p className="hint">Gdy żadna z opcji układania poniżej nie wyznacza startu, płytki układamy {t.start === "center" ? "od środka" : "od lewego narożnika"}.</p>}
      <LayoutOptions surface={surface} rules={project.layoutRules[surface === "wall" ? "wall" : "floor"]}
        straight={t.pattern === "straight"} hasDoor={pickEntryDoor(project) !== null} pitchDiffers={pitchDiffers(project)}
        applied={appliedRules(layout, surface)} dispatch={dispatch} />
      <p className="hint">Podaj wymiar z opakowania lub karty technicznej</p>
      {note && <p className="hint">{note}</p>}
      <div className="grid2" style={{ marginTop: 8 }}>
        <label className="f">Zapas (z powierzchni)
          <NumberField value={t.wastePct} unit="%" min={0} invalid={bad("wastePct")} onChange={num("wastePct")} /></label>
        <label className="f">Na stłuczki (z ułożenia)
          <NumberField value={t.breakagePct} unit="%" min={0} invalid={bad("breakagePct")} onChange={num("breakagePct")} /></label>
        {t.pattern === "straight" && <label className="f">Zapas na cięcie (z ułożenia)
          <NumberField value={t.cutMargin} unit="cm" min={0} invalid={bad("cutMargin")} onChange={num("cutMargin")} /></label>}
      </div>
      <p className="hint">{wasteHint(t.pattern)}</p>
      {t.pattern === "straight" && <p className="hint">Szerokość cięcia i zapas na nierówną krawędź. Gdy resztka płytki jest większa niż inny docinek plus ten zapas, liczymy ją ponownie.</p>}
      <div className="grid2" style={{ marginTop: 8 }}>
        <label className="f">Cena
          <NumberField value={t.pricePerM2} unit="zł/m²" min={0} allowEmpty onChange={v => setTiles({ pricePerM2: v })} /></label>
      </div>
      <p className="hint">Koszt liczymy od pełnych paczek, bo tak kupisz płytki w sklepie. Wyliczenie cen jest w widoku Kosztorys.</p>

      <div className="chem">
        <label className="toggle"><input type="checkbox" checked={t.chem.on}
          onChange={e => setChem({ on: e.target.checked })} /> Licz klej i fugę</label>
        {t.chem.on && (
          <>
            <div className="grid2">
              <label className="f">Grubość płytki
                <NumberField value={t.chem.thickness} unit="mm" min={0.1} invalid={bad("thickness")} onChange={chemNum("thickness")} /></label>
              <label className="f">Zużycie kleju
                <NumberField value={t.chem.gluePerM2} unit="kg/m²" min={0.1} invalid={bad("gluePerM2")} onChange={chemNum("gluePerM2")} /></label>
              <label className="f">Worek kleju
                <NumberField value={t.chem.bagKg} unit="kg" min={0.1} invalid={bad("bagKg")} onChange={chemNum("bagKg")} /></label>
              <label className="f">Cena worka
                <NumberField value={t.chem.bagPrice} unit="zł" min={0} allowEmpty onChange={v => setChem({ bagPrice: v })} /></label>
              <label className="f">Opakowanie fugi
                <NumberField value={t.chem.packKg} unit="kg" min={0.1} invalid={bad("packKg")} onChange={chemNum("packKg")} /></label>
              <label className="f">Cena opakowania
                <NumberField value={t.chem.packPrice} unit="zł" min={0} allowEmpty onChange={v => setChem({ packPrice: v })} /></label>
            </div>
            <p className="hint">{glueHint(t.a, t.b)}</p>
          </>
        )}
      </div>

      <LookFields surface={surface} project={project} dispatch={dispatch} />
    </Step>
  );
}

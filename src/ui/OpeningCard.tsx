import { round1 } from "../engine/format";
import type { Issue } from "../engine/validate";
import type { Opening, WallId } from "../engine/types";
import { TrashIcon } from "./icons";
import { formatNumber, NumberField } from "./NumberField";

interface Props {
  opening: Opening;
  neighbours: [WallId, WallId];
  issues: Issue[];
  onChange(patch: Partial<Opening>): void;
  onRemove(): void;
  entry?: boolean;
  onEntryChange?(on: boolean): void;
}

export function OpeningCard({ opening: o, neighbours, issues, onChange, onRemove, entry, onEntryChange }: Props) {
  const door = o.type === "door";
  const zone = o.type === "zone";
  const zoneTiled = zone && o.tiled !== false;
  const num = (key: "width" | "height" | "offset" | "sill" | "revealDepth") => (v: number | null) => {
    if (v !== null) onChange({ [key]: v });
  };
  return (
    <div className="opening">
      <header>{door ? "Drzwi" : zone ? "Strefa" : "Okno"}
        <button type="button" className="x" aria-label="Usuń otwór" title="Usuń" onClick={onRemove}><TrashIcon /></button>
      </header>
      {zone && (
        <label className="toggle" style={{ margin: "0 0 8px" }}>
          <input type="checkbox" checked={zoneTiled} onChange={e => onChange({ tiled: e.target.checked })} /> Płytki w strefie
        </label>
      )}
      {door && onEntryChange && (
        <label className="toggle" style={{ margin: "0 0 8px" }}>
          <input type="checkbox" checked={!!entry} onChange={e => onEntryChange(e.target.checked)} /> Drzwi wejściowe
        </label>
      )}
      <div className="grid2">
        <label className="f">Szerokość
          <NumberField value={o.width} unit="cm" min={0.1} onChange={num("width")} /></label>
        <label className="f">Wysokość
          <NumberField value={o.height} unit="cm" min={0.1} onChange={num("height")} /></label>
        <label className="f">
          <span>Od ściany <select className="from" value={o.fromWall} aria-label="Od ściany"
            onChange={e => onChange({ fromWall: e.target.value })}>
            {neighbours.map((id, i) => <option key={id} value={id}>{i === 0 ? "lewej" : "prawej"}</option>)}
          </select></span>
          <NumberField value={o.offset} unit="cm" onChange={num("offset")} /></label>
        {!door && (
          <label className="f">Od podłogi
            <NumberField value={o.sill} unit="cm" onChange={num("sill")} /></label>
        )}
        <label className="f" title="Głębokość wnęki (ościeża): o ile okno, drzwi lub strefa są cofnięte względem ściany">Głębokość
          <NumberField value={o.revealDepth} unit="cm" onChange={num("revealDepth")} /></label>
      </div>
      {!door && <p className="suggest">Górna krawędź{zone ? "" : " okna"}: {formatNumber(round1(o.sill + o.height))} cm.</p>}
      <label className="toggle" style={{ margin: "8px 0 0" }}>
        <input type="checkbox" checked={zoneTiled || o.tiledReveal} disabled={zoneTiled || !(o.revealDepth > 0)}
          onChange={e => onChange({ tiledReveal: e.target.checked })} /> Płytki na ościeżu
      </label>
      {issues.map(i => <p key={i.message} className="warn">{i.message}</p>)}
    </div>
  );
}

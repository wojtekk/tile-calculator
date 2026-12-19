import type { Project, Surface } from "../engine/types";
import type { Action } from "../state/reducer";

interface Props { surface: Surface; project: Project; dispatch(a: Action): void }

/** "Wygląd": colours of the tile, grout and (walls only) the bare wall, plus the tile photo upload (wired in Task 14). */
export function LookFields({ surface, project, dispatch }: Props) {
  const wall = surface === "wall";
  const look = (wall ? project.wallTiles : project.floorTiles).look;
  const setLook = (patch: Partial<typeof look>) => dispatch({ type: "setLook", surface, patch });
  return (
    <div className="look">
      <p className="look-h">Wygląd {wall ? "ścian" : "podłogi"}</p>
      <div className="colors">
        <label className="color"><input type="color" value={look.tileColor.toLowerCase()}
          onChange={e => setLook({ tileColor: e.target.value })} /> Płytka</label>
        <label className="color"><input type="color" value={look.groutColor.toLowerCase()}
          onChange={e => setLook({ groutColor: e.target.value })} /> Fuga</label>
        {wall && (
          <label className="color"><input type="color" value={project.wallColor.toLowerCase()}
            onChange={e => dispatch({ type: "setWallColor", color: e.target.value })} /> Ściana bez płytek</label>
        )}
      </div>
      <div className="photo">
        <div className="swatch" aria-hidden="true">+</div>
        <div>
          <button type="button" className="btn">Wgraj zdjęcie płytki {wall ? "ściennej" : "podłogowej"}</button>
          <p className="hint">Potem zaznaczysz na zdjęciu jedną płytkę.</p>
        </div>
      </div>
    </div>
  );
}

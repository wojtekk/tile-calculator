import { useEffect, useRef, useState } from "react";
import type { Project, Surface } from "../engine/types";
import type { Action } from "../state/reducer";
import { PhotoCrop, type CroppedPhoto } from "./PhotoCrop";

interface Props { surface: Surface; project: Project; dispatch(a: Action): void }

const READ_FAILED = "Nie udało się wczytać zdjęcia. Wybierz plik JPG, PNG albo WebP.";

/** "Wygląd": colours of the tile, grout and (walls only) the bare wall, plus the tile photo upload and crop. */
export function LookFields({ surface, project, dispatch }: Props) {
  const wall = surface === "wall";
  const look = (wall ? project.wallTiles : project.floorTiles).look;
  const setLook = (patch: Partial<typeof look>) => dispatch({ type: "setLook", surface, patch });
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = useRef<string | null>(null);

  const release = () => { if (url.current) { URL.revokeObjectURL(url.current); url.current = null; } };
  useEffect(() => release, []);

  function pick(file: File) {
    release();
    const src = URL.createObjectURL(file);
    url.current = src;
    const img = new Image();
    img.onload = () => { setError(null); setSource(img); };
    img.onerror = () => { release(); setError(READ_FAILED); };
    img.src = src;
  }
  function close() { setSource(null); release(); }
  function save({ photo, color }: CroppedPhoto) {
    setLook({ photo, tileColor: color });
    close();
  }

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
        <div className="swatch" aria-hidden="true" style={look.photo ? { backgroundImage: `url("${look.photo}")`, backgroundSize: "cover" } : undefined}>
          {look.photo ? null : "+"}
        </div>
        <div>
          <button type="button" className="btn" onClick={() => input.current?.click()}>
            {look.photo ? "Zmień zdjęcie płytki" : `Wgraj zdjęcie płytki ${wall ? "ściennej" : "podłogowej"}`}
          </button>
          {look.photo && <button type="button" className="btn ghost" onClick={() => setLook({ photo: null })}>Usuń zdjęcie</button>}
          <p className="hint">Potem zaznaczysz na zdjęciu jedną płytkę.</p>
          <input ref={input} type="file" accept="image/*" className="visually-hidden-input" aria-label="Zdjęcie płytki"
            onChange={e => {
              const f = e.target.files?.[0];
              e.target.value = ""; // allow picking the same file again
              if (f) pick(f);
            }} />
        </div>
      </div>
      {error && <p className="banner" role="alert">{error}</p>}
      {source && <PhotoCrop source={source} onSave={save} onCancel={close} />}
    </div>
  );
}

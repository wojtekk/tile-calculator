import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Project, Surface } from "../engine/types";
import type { Action } from "../state/reducer";
import { PhotoCrop, type CroppedPhoto } from "./PhotoCrop";

interface Props { surface: Surface; project: Project; dispatch(a: Action): void }

/** "Look": colours of the tile, grout and (walls only) the bare wall, plus the tile photo upload and crop. */
export function LookFields({ surface, project, dispatch }: Props) {
  const { t } = useTranslation();
  const wall = surface === "wall";
  const look = (wall ? project.wallTiles : project.floorTiles).look;
  const setLook = (patch: Partial<typeof look>) => dispatch({ type: "setLook", surface, patch });
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState(false);
  const url = useRef<string | null>(null);

  const release = () => { if (url.current) { URL.revokeObjectURL(url.current); url.current = null; } };
  useEffect(() => release, []);

  function pick(file: File) {
    release();
    const src = URL.createObjectURL(file);
    url.current = src;
    const img = new Image();
    img.onload = () => { setError(false); setSource(img); };
    img.onerror = () => { release(); setError(true); };
    img.src = src;
  }
  function close() { setSource(null); release(); }
  function save({ photo, color }: CroppedPhoto) {
    setLook({ photo, tileColor: color });
    close();
  }

  return (
    <div className="look">
      <p className="look-h">{t(wall ? "look.titleWall" : "look.titleFloor")}</p>
      <div className="colors">
        <label className="color"><input type="color" value={look.tileColor.toLowerCase()}
          onChange={e => setLook({ tileColor: e.target.value })} /> {t("look.tile")}</label>
        <label className="color"><input type="color" value={look.groutColor.toLowerCase()}
          onChange={e => setLook({ groutColor: e.target.value })} /> {t("look.grout")}</label>
        {wall && (
          <label className="color"><input type="color" value={project.wallColor.toLowerCase()}
            onChange={e => dispatch({ type: "setWallColor", color: e.target.value })} /> {t("look.bareWall")}</label>
        )}
      </div>
      <div className="photo">
        <div className="swatch" aria-hidden="true" style={look.photo ? { backgroundImage: `url("${look.photo}")`, backgroundSize: "cover" } : undefined}>
          {look.photo ? null : "+"}
        </div>
        <div>
          <button type="button" className="btn" onClick={() => input.current?.click()}>
            {look.photo ? t("look.photoChange") : t(wall ? "look.photoUploadWall" : "look.photoUploadFloor")}
          </button>
          {look.photo && <button type="button" className="btn ghost" onClick={() => setLook({ photo: null })}>{t("look.photoRemove")}</button>}
          <p className="hint">{t("look.photoHint")}</p>
          <input ref={input} type="file" accept="image/*" className="visually-hidden-input" aria-label={t("look.photoInput")}
            onChange={e => {
              const f = e.target.files?.[0];
              e.target.value = ""; // allow picking the same file again
              if (f) pick(f);
            }} />
        </div>
      </div>
      {error && <p className="banner" role="alert">{t("look.readFailed")}</p>}
      {source && <PhotoCrop source={source} onSave={save} onCancel={close} />}
    </div>
  );
}

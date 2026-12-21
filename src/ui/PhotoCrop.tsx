import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { averageColor, fitWithin } from "../viz/photo";

export interface CroppedPhoto { photo: string; color: string }
interface Props { source: HTMLImageElement; onSave(r: CroppedPhoto): void; onCancel(): void }
interface Box { x: number; y: number; w: number; h: number }

const MIN_SIDE = 8; // px on screen

/** Crop the tile out of the uploaded picture and return it as a JPEG data URL (at most 1024 px) with its average colour. */
export function cropPhoto(img: HTMLImageElement, box: Box, shown: { w: number; h: number }): CroppedPhoto | null {
  const kx = img.naturalWidth / shown.w, ky = img.naturalHeight / shown.h;
  const sx = box.x * kx, sy = box.y * ky, sw = Math.max(1, box.w * kx), sh = Math.max(1, box.h * ky);
  const out = fitWithin(Math.round(sw), Math.round(sh));
  const canvas = document.createElement("canvas");
  canvas.width = out.w; canvas.height = out.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff"; // transparent pixels must not turn black in the JPEG and the average colour
  ctx.fillRect(0, 0, out.w, out.h);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, out.w, out.h);
  // middle half of the tile (half of each side), so grout lines and edges do not tint the colour
  const mid = ctx.getImageData(Math.floor(out.w / 4), Math.floor(out.h / 4), Math.max(1, Math.floor(out.w / 2)), Math.max(1, Math.floor(out.h / 2)));
  return { photo: canvas.toDataURL("image/jpeg", 0.85), color: averageColor(mid.data) };
}

export function PhotoCrop({ source, onSave, onCancel }: Props) {
  const { t } = useTranslation();
  const img = useRef<HTMLImageElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [error, setError] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onCancel]);

  const at = (e: React.PointerEvent): { x: number; y: number } => {
    const r = img.current!.getBoundingClientRect();
    return { x: Math.min(r.width, Math.max(0, e.clientX - r.left)), y: Math.min(r.height, Math.max(0, e.clientY - r.top)) };
  };
  const down = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = at(e);
    setBox(null);
  };
  const move = (e: React.PointerEvent) => {
    const s = drag.current;
    if (!s) return;
    const p = at(e);
    setBox({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
  };
  const up = () => { drag.current = null; };
  const usable = box !== null && box.w >= MIN_SIDE && box.h >= MIN_SIDE;

  function save() {
    const el = img.current;
    if (!el || !box || !usable) return;
    const r = el.getBoundingClientRect();
    const result = cropPhoto(source, box, { w: r.width, h: r.height });
    if (result) onSave(result); else setError(true);
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={t("photo.title")}>
        <h2>{t("photo.title")}</h2>
        <p className="hint">{t("photo.hint")}</p>
        <div className="crop" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <img ref={img} src={source.src} alt={t("photo.alt")} draggable={false} />
          {box && <div className="crop-box" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />}
        </div>
        {error && <p className="banner" role="alert">{t("photo.cropFailed")}</p>}
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onCancel}>{t("photo.cancel")}</button>
          <button type="button" className="btn" disabled={!usable} onClick={save}>{t("photo.use")}</button>
        </div>
      </div>
    </div>
  );
}

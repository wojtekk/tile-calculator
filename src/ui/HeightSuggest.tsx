import { useTranslation } from "react-i18next";
import { heightHint, type HeightHint } from "../engine/heightHint";
import type { TileSettings } from "../engine/types";
import { formatNumber } from "./NumberField";

/** Suggested heights worth offering as buttons: positive and not above the room (heightHint may return `down <= 0`). */
export function chipHeights(hint: HeightHint, roomHeight: number): number[] {
  if (!hint || hint.kind !== "cut") return [];
  return [hint.down, hint.up].filter((v): v is number => v !== null && v > 0 && v <= roomHeight);
}

interface Props { tileHeight: number; roomHeight: number; tiles: TileSettings; onPick(v: number): void }

export function HeightSuggest({ tileHeight, roomHeight, tiles, onPick }: Props) {
  const { t } = useTranslation();
  const hint = heightHint(tileHeight, roomHeight, tiles);
  if (!hint) return null;
  if (hint.kind === "whole") {
    return <p className="suggest ok">{t("suggest.whole", { rows: hint.rows })}</p>;
  }
  return (
    <p className="suggest">
      {t(tiles.startV === "top" ? "suggest.stripBottom" : "suggest.stripTop", { strip: formatNumber(hint.strip) })}
      {chipHeights(hint, roomHeight).map(v => (
        <button key={v} type="button" className="chip" onClick={() => onPick(v)}>{formatNumber(v)} cm</button>
      ))}
    </p>
  );
}

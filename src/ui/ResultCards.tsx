import { useTranslation } from "react-i18next";
import { msgId, uniqueMsgs } from "../engine/msg";
import type { Results, SurfaceResult } from "../engine/results";
import type { Look, Project, Surface } from "../engine/types";
import { useFmt, type Fmt } from "../i18n/format";
import { bandStyle } from "./contrast";
import { HelpButton } from "./help/HelpContext";
import { diffText, glueText, groutText, packsText } from "./resultText";

function Chip({ label, children, muted, help }: { label: string; children: React.ReactNode; muted?: boolean; help?: React.ReactNode }) {
  return <div className={"fact" + (muted ? " diff" : "")}><dt>{label}</dt><dd><b>{children}</b>{help}</dd></div>;
}

function Card({ surface, title, res, look, wastePct, breakagePct, f }:
  { f: Fmt; surface: Surface; title: string; res: SurfaceResult; look: Look; wastePct: number; breakagePct: number }) {
  const { t } = useTranslation();
  const m2Text = (cm2: number): string => `${f.m2(cm2)} m²`;
  const cls = "res" + (surface === "floor" ? " floor" : "");
  const style = bandStyle(look.tileColor);
  if (!res.ok) {
    const messages = uniqueMsgs(res.issues.map(i => i.msg));
    return (
      <div className={cls}>
        <div className="band" style={style}><span className="what">{title}</span><span className="num">—</span></div>
        <div className="msgs">{messages.map(m => <p key={msgId(m)} className="warn">{t(m.key, m.params ?? {})}</p>)}</div>
      </div>
    );
  }
  const { buy, chem } = res;
  return (
    <div className={cls}>
      <div className="band" style={style}>
        <span className="what">{title}</span>
        <span className="count">
          <span className="num" title={t("results.breakageTitle", { pct: f.num(breakagePct) })}>{res.layoutTotal}<small>{t("units.pcsShort")}</small></span>
          <span className="pk">{buy.packs !== null ? packsText(t, buy.packs) : ""}</span>
        </span>
      </div>
      <dl className="facts-grid">
        <Chip label={t("results.toBuy")}>{m2Text(buy.m2 * 1e4)}</Chip>
        {chem && <Chip label={t("cost.item.glue")}>{glueText(t, f, chem.bags, chem.glueKg)}</Chip>}
        {chem && <Chip label={t("cost.item.grout")}>{groutText(t, f, chem.packs, chem.groutKg)}</Chip>}
        <Chip label={t("results.net")}>{m2Text(res.netCm2)}</Chip>
        <Chip label={t("results.fromLayout")}>{t("units.pcs", { count: res.layoutSum })}</Chip>
        <Chip label={t("results.wholeCut")} muted>{res.whole} / {res.cut}</Chip>
        {res.fromOffcuts > 0 && <Chip label={t("results.fromOffcuts")} muted>{res.fromOffcuts}</Chip>}
        {res.revealTiles > 0 && <Chip label={t("results.reveals")} muted>{res.revealTiles}</Chip>}
        <Chip label={t("results.fromArea", { pct: f.num(wastePct) })}>{t("units.pcs", { count: res.areaPcs })}</Chip>
        <Chip label={t("results.diffLabel")} help={<HelpButton section="results" label={t("results.diffHelp")} />}>{diffText(t, res.diffPcs, res.diffPct)}</Chip>
      </dl>
      <div className="msgs">{res.warnings.map(w => <p key={msgId(w)} className="warn">{t(w.key, w.params ?? {})}</p>)}</div>
    </div>
  );
}

/** Quantities only, no prices (those live in Kosztorys). */
export function ResultCards({ project, results }: { project: Project; results: Results }) {
  const { t } = useTranslation();
  const { wallTiles: w, floorTiles: ft } = project;
  const f = useFmt(project.currency);
  return (
    <section className="results" aria-label={t("results.label")}>
      <Card surface="wall" title={t("cost.surface.wall")} res={results.walls} look={w.look} wastePct={w.wastePct} breakagePct={w.breakagePct} f={f} />
      <Card surface="floor" title={t("cost.surface.floor")} res={results.floor} look={ft.look} wastePct={ft.wastePct} breakagePct={ft.breakagePct} f={f} />
    </section>
  );
}

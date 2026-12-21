import { m2 } from "../engine/format";
import { useTranslation } from "react-i18next";
import { msgId, uniqueMsgs } from "../engine/msg";
import type { Results, SurfaceResult } from "../engine/results";
import type { Look, Project, Surface } from "../engine/types";
import { bandStyle } from "./contrast";
import { HelpButton } from "./help/HelpContext";
import { diffText, glueText, groutText, packsText } from "./resultText";

const m2Text = (cm2: number): string => `${m2(cm2)} m²`;

function Chip({ label, children, muted, help }: { label: string; children: React.ReactNode; muted?: boolean; help?: React.ReactNode }) {
  return <div className={"fact" + (muted ? " diff" : "")}><dt>{label}</dt><dd><b>{children}</b>{help}</dd></div>;
}

function Card({ surface, title, res, look, wastePct, breakagePct }:
  { surface: Surface; title: string; res: SurfaceResult; look: Look; wastePct: number; breakagePct: number }) {
  const { t } = useTranslation();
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
          <span className="num" title={`Z ułożenia + ${breakagePct} % na stłuczki`}>{res.layoutTotal}<small>szt.</small></span>
          <span className="pk">{buy.packs !== null ? packsText(buy.packs) : ""}</span>
        </span>
      </div>
      <dl className="facts-grid">
        <Chip label="Do kupienia">{m2Text(buy.m2 * 1e4)}</Chip>
        {chem && <Chip label="Klej">{glueText(chem.bags, chem.glueKg)}</Chip>}
        {chem && <Chip label="Fuga">{groutText(chem.packs, chem.groutKg)}</Chip>}
        <Chip label="Powierzchnia netto">{m2Text(res.netCm2)}</Chip>
        <Chip label="Z ułożenia">{res.layoutSum} szt.</Chip>
        <Chip label="Całe / docinane" muted>{res.whole} / {res.cut}</Chip>
        {res.fromOffcuts > 0 && <Chip label="Z resztek" muted>{res.fromOffcuts}</Chip>}
        {res.revealTiles > 0 && <Chip label="Ościeża" muted>{res.revealTiles}</Chip>}
        <Chip label={`Z powierzchni (+${wastePct} %)`}>{res.areaPcs} szt.</Chip>
        <Chip label="Różnica metod" help={<HelpButton section="results" label="Pomoc: różnica między metodami" />}>{diffText(res.diffPcs, res.diffPct)}</Chip>
      </dl>
      <div className="msgs">{res.warnings.map(w => <p key={msgId(w)} className="warn">{t(w.key, w.params ?? {})}</p>)}</div>
    </div>
  );
}

/** Quantities only, no prices (those live in Kosztorys). */
export function ResultCards({ project, results }: { project: Project; results: Results }) {
  const { wallTiles: w, floorTiles: f } = project;
  return (
    <section className="results" aria-label="Wynik">
      <Card surface="wall" title="Ściany" res={results.walls} look={w.look} wastePct={w.wastePct} breakagePct={w.breakagePct} />
      <Card surface="floor" title="Podłoga" res={results.floor} look={f.look} wastePct={f.wastePct} breakagePct={f.breakagePct} />
    </section>
  );
}

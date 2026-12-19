import { m2 } from "../engine/format";
import type { Results, SurfaceResult } from "../engine/results";
import type { Project, Surface } from "../engine/types";
import { diffText, glueText, groutText, packsText } from "./resultText";

const m2Text = (cm2: number): string => `${m2(cm2)} m²`;

function Card({ surface, title, res, wastePct, breakagePct }:
  { surface: Surface; title: string; res: SurfaceResult; wastePct: number; breakagePct: number }) {
  if (!res.ok) {
    const messages = [...new Set(res.issues.map(i => i.message))];
    return (
      <div className={"res" + (surface === "floor" ? " floor" : "")}>
        <div className="big"><span className="what">{title}</span><span className="num">—</span></div>
        <div>{messages.map(m => <p key={m} className="warn">{m}</p>)}</div>
      </div>
    );
  }
  const { buy, chem } = res;
  return (
    <div className={"res" + (surface === "floor" ? " floor" : "")}>
      <div className="big">
        <span className="what">{title}</span>
        <span className="num" title={`Z ułożenia + ${breakagePct} % na stłuczki`}>{res.layoutTotal}<small>szt.</small></span>
        <span className="pk">{buy.packs !== null ? packsText(buy.packs) : ""}</span>
      </div>
      <dl className="facts">
        <dt>Do kupienia</dt><dd>{m2Text(buy.m2 * 1e4)}</dd>
        {chem && <><dt>Klej</dt><dd>{glueText(chem.bags, chem.glueKg)}</dd></>}
        {chem && <><dt>Fuga</dt><dd>{groutText(chem.packs, chem.groutKg)}</dd></>}
        <dt>Powierzchnia netto</dt><dd>{m2Text(res.netCm2)}</dd>
        <dt>Z ułożenia</dt><dd>{res.layoutSum} szt.</dd>
        <dt className="diff">całe / docinane</dt><dd className="diff">{res.whole} / {res.cut}</dd>
        {res.revealTiles > 0 && <><dt className="diff">ościeża</dt><dd className="diff">{res.revealTiles}</dd></>}
        <dt>Z powierzchni (+{wastePct} %)</dt><dd>{res.areaPcs} szt.</dd>
        <dt>Różnica metod</dt><dd>{diffText(res.diffPcs, res.diffPct)}</dd>
      </dl>
      {res.warnings.map(w => <p key={w} className="warn">{w}</p>)}
    </div>
  );
}

/** Quantities only, no prices (those live in Kosztorys). */
export function ResultCards({ project, results }: { project: Project; results: Results }) {
  const { wallTiles: w, floorTiles: f } = project;
  return (
    <section className="results" aria-label="Wynik">
      <Card surface="wall" title="Ściany" res={results.walls} wastePct={w.wastePct} breakagePct={w.breakagePct} />
      <Card surface="floor" title="Podłoga" res={results.floor} wastePct={f.wastePct} breakagePct={f.breakagePct} />
    </section>
  );
}

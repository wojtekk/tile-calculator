import { useTranslation } from "react-i18next";
import { zl } from "../engine/format";
import { costTable } from "../engine/cost";
import type { Results } from "../engine/results";
import type { Project } from "../engine/types";

const value = (v: number | null): string => (v !== null && v > 0 ? zl(v) : "—");

/** Every priced item per surface, surface subtotals and the grand total; items without a price show "—". */
export function CostView({ project, results }: { project: Project; results: Results }) {
  const { t } = useTranslation();
  const { sections, total } = costTable(results, project);
  return (
    <>
      <div className="caption"><b>Kosztorys</b> · ceny podajesz w kroku 3, osobno dla ścian i podłogi</div>
      <div className="list">
        <table>
          <thead><tr><th>Pozycja</th><th className="n">Ilość</th><th className="n">Cena</th><th className="n">Wartość</th></tr></thead>
          <tbody>
            {sections.flatMap(s => [
              <tr key={s.surface} className="grp"><td>{s.title}</td><td></td><td></td><td></td></tr>,
              ...(s.skipped ? [
                <tr key={s.surface + "skip"} className="sub">
                  <td>Nie policzono — popraw dane</td><td colSpan={3}>{s.issues.map(m => t(m.key, m.params ?? {})).join(" ")}</td>
                </tr>,
              ] : []),
              ...s.rows.map(r => (
                <tr key={s.surface + r.label} className="sub">
                  <td>{r.label}</td><td className="n">{r.qty}</td><td className="n">{r.price}</td><td className="n">{value(r.value)}</td>
                </tr>
              )),
              <tr key={s.surface + "sum"} className="sum">
                <td>{s.title} razem</td><td></td><td></td><td className="n">{s.skipped ? "—" : value(s.total)}</td>
              </tr>,
            ])}
            <tr className="total"><td>Razem</td><td></td><td></td><td className="n">{total === null ? "—" : value(total)}</td></tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

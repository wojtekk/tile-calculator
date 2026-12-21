import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { costTable, type CostRow } from "../engine/cost";
import type { Results } from "../engine/results";
import type { Project } from "../engine/types";
import { useFmt, type Fmt } from "../i18n/format";

const UNIT_PRICE_KEY = { tiles: "units.perM2", glue: "units.perBag", grout: "units.perPack" } as const;

/** Quantity cell: "3 paczki · 4,29 m²" for tiles, "5 worków po 25 kg" for glue and grout. */
function qtyText(t: TFunction, f: Fmt, r: CostRow): string {
  const qty = t(`units.${r.unit}`, { count: r.qty });
  return r.item === "tiles" ? `${qty} · ${f.m2((r.m2 ?? 0) * 1e4)} m²` : t("cost.each", { qty, kg: f.num(r.kgPer ?? 0) });
}

/** Every priced item per surface, surface subtotals and the grand total; items without a price show "—". */
export function CostView({ project, results }: { project: Project; results: Results }) {
  const { t } = useTranslation();
  const f = useFmt(project.currency);
  const value = (v: number | null): string => (v !== null && v > 0 ? f.money(v) : "—");
  const { sections, total } = costTable(results, project);
  return (
    <>
      <div className="caption"><b>{t("cost.title")}</b> · {t("cost.hint")}</div>
      <div className="list">
        <table>
          <thead><tr><th>{t("cost.col.item")}</th><th className="n">{t("cost.col.qty")}</th><th className="n">{t("cost.col.price")}</th><th className="n">{t("cost.col.value")}</th></tr></thead>
          <tbody>
            {sections.flatMap(s => [
              <tr key={s.surface} className="grp"><td>{t(`cost.surface.${s.surface}`)}</td><td></td><td></td><td></td></tr>,
              ...(s.skipped ? [
                <tr key={s.surface + "skip"} className="sub">
                  <td>{t("cost.skipped")}</td><td colSpan={3}>{s.issues.map(m => t(m.key, m.params ?? {})).join(" ")}</td>
                </tr>,
              ] : []),
              ...s.rows.map(r => (
                <tr key={s.surface + r.item} className="sub">
                  <td>{t(`cost.item.${r.item}`)}</td><td className="n">{qtyText(t, f, r)}</td>
                  <td className="n">{r.unitPrice === null ? "—" : f.unitPrice(r.unitPrice) + t(UNIT_PRICE_KEY[r.item])}</td><td className="n">{value(r.value)}</td>
                </tr>
              )),
              <tr key={s.surface + "sum"} className="sum">
                <td>{t("cost.surfaceTotal", { surface: t(`cost.surface.${s.surface}`) })}</td><td></td><td></td><td className="n">{s.skipped ? "—" : value(s.total)}</td>
              </tr>,
            ])}
            <tr className="total"><td>{t("list.total")}</td><td></td><td></td><td className="n">{total === null ? "—" : value(total)}</td></tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

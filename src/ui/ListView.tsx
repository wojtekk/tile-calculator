import { useTranslation } from "react-i18next";
import type { SurfaceReport } from "../engine/areas";
import { useFmt } from "../i18n/format";
import { listRows } from "./listRows";

/** The table of surfaces (walls with openings and reveals, floor, totals). The last row is always the grand total. */
export function ListView({ report }: { report: SurfaceReport }) {
  const { t } = useTranslation();
  const rows = listRows(report, t, useFmt("PLN"));
  return (
    <>
      <div className="caption"><b>{t("list.title")}</b> · {t("list.hint")}</div>
      <div className="list">
        <table>
          <thead><tr><th>{t("list.col.surface")}</th><th>{t("list.col.size")}</th><th className="n">m²</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={r.kind === "wall" ? undefined : i === rows.length - 1 ? "total" : r.kind}>
                <td>{r.name}</td><td>{r.size}</td><td className="n">{r.area}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

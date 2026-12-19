import { listRows, type SurfaceReport } from "../engine/areas";

/** The table of surfaces (walls with openings and reveals, floor, totals). */
export function ListView({ report }: { report: SurfaceReport }) {
  const rows = listRows(report);
  return (
    <>
      <div className="caption"><b>Lista powierzchni</b> · wymiary w cm, powierzchnie w m²</div>
      <div className="list">
        <table>
          <thead><tr><th>Powierzchnia</th><th>Wymiar</th><th className="n">m²</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={r.kind === "wall" ? undefined : r.kind === "sum" && r.name === "Razem" ? "total" : r.kind}>
                <td>{r.name}</td><td>{r.size}</td><td className="n">{r.area}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

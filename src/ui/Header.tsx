import { useRef } from "react";
import { HelpButton } from "./help/HelpContext";

interface Props { onImport(file: File): void; onExport(): void; onNew(): void; errors: string[] }

export function Header({ onImport, onExport, onNew, errors }: Props) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <div className="brand">
        <h1>Planner płytek<HelpButton section="top" label="Pomoc: jak liczymy płytki" /></h1>
        <div className="file">
          <button type="button" className="btn ghost" onClick={() => file.current?.click()}>Importuj</button>
          <button type="button" className="btn ghost" onClick={onExport}>Eksportuj</button>
          <button type="button" className="btn ghost" onClick={onNew}>Nowy projekt</button>
          <input ref={file} type="file" accept="application/json,.json" className="visually-hidden-input"
            onChange={e => {
              const f = e.target.files?.[0];
              e.target.value = ""; // allow importing the same file again
              if (f) onImport(f);
            }} />
        </div>
      </div>
      {errors.map(m => <div key={m} className="banner" role="alert">{m}</div>)}
    </>
  );
}

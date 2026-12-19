import { useRef } from "react";
import { useHelp } from "./help/HelpContext";
import { ExportIcon, HelpIcon, ImportIcon, NewProjectIcon } from "./icons";

interface Props { onImport(file: File): void; onExport(): void; onNew(): void; errors: string[] }

export function Header({ onImport, onExport, onNew, errors }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const { open } = useHelp();
  return (
    <>
      <div className="brand">
        <h1>Planner płytek</h1>
        <div className="file">
          <button type="button" className="tool" title="Importuj projekt z pliku" aria-label="Importuj" onClick={() => file.current?.click()}><ImportIcon /></button>
          <button type="button" className="tool" title="Eksportuj projekt do pliku" aria-label="Eksportuj" onClick={onExport}><ExportIcon /></button>
          <button type="button" className="tool" title="Nowy projekt" aria-label="Nowy projekt" onClick={onNew}><NewProjectIcon /></button>
          <button type="button" className="tool" title="Jak liczymy płytki" aria-label="Pomoc: jak liczymy płytki" onClick={() => open("top")}><HelpIcon /></button>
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

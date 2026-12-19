import { useState } from "react";
import { exportJson, importJson } from "./state/storage";
import { wallIds } from "./engine/shape";
import type { WallId } from "./engine/types";
import { useProject } from "./state/useProject";
import { Header } from "./ui/Header";
import { RoomStep } from "./ui/RoomStep";
import { WallsStep } from "./ui/WallsStep";
import "./styles.css";

const NEW_PROJECT_PROMPT = "Zacząć nowy projekt? Obecny zostanie zastąpiony domyślnym.";
const READ_FAILED = "Nie udało się odczytać pliku.";

function downloadJson(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "planner-plytek.json";
  a.click();
  URL.revokeObjectURL(url);
}

export function App() {
  const { project, dispatch, results, issues, saveError } = useProject();
  const [pickedWall, setPickedWall] = useState<WallId>("A");
  const [importError, setImportError] = useState<string | null>(null);
  const ids = wallIds(project.shape.kind);
  const wallId = ids.includes(pickedWall) ? pickedWall : ids[0];

  async function onImport(file: File) {
    let text: string;
    try { text = await file.text(); } catch { setImportError(READ_FAILED); return; }
    const r = importJson(text);
    if (r.ok) { setImportError(null); dispatch({ type: "replace", project: r.project }); }
    else setImportError(r.message);
  }

  return (
    <div className="app">
      <aside className="form" aria-label="Dane pomieszczenia">
        <Header
          errors={[importError, saveError].filter((m): m is string => m !== null)}
          onImport={onImport}
          onExport={() => downloadJson(exportJson(project))}
          onNew={() => { if (window.confirm(NEW_PROJECT_PROMPT)) { setImportError(null); dispatch({ type: "reset" }); } }} />
        <RoomStep project={project} issues={issues} dispatch={dispatch} />
        <WallsStep project={project} issues={issues} wallId={wallId} onSelect={setPickedWall} dispatch={dispatch} />
      </aside>
      <main className="stage">
        <div className="stage-bar" />
        <div className="canvas">
          <div className="caption">Podgląd pojawi się wkrótce.</div>
          <div className="placeholder"><pre>{JSON.stringify(results, null, 2)}</pre></div>
        </div>
      </main>
    </div>
  );
}

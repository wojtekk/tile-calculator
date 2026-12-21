import { useState } from "react";
import { exportJson, importJson } from "./state/storage";
import { wallIds } from "./engine/shape";
import type { WallId } from "./engine/types";
import { useProject } from "./state/useProject";
import { CostView } from "./ui/CostView";
import { Header } from "./ui/Header";
import { ListView } from "./ui/ListView";
import { PlanSketch } from "./ui/PlanSketch";
import { ResultCards } from "./ui/ResultCards";
import { RoomStep } from "./ui/RoomStep";
import { Stage, type StageView } from "./ui/Stage";
import { SurfaceStep, type Picked } from "./ui/SurfaceStep";
import { FloorPlan } from "./viz/FloorPlan";
import { Scene3D } from "./viz/Scene3D";
import { WallElevation } from "./viz/WallElevation";
import { HelpArticle } from "./ui/help/HelpArticle";
import { HelpContext, type HelpSection } from "./ui/help/HelpContext";
import "./styles.css";

const NEW_PROJECT_PROMPT = "Zacząć nowy projekt? Obecny zostanie zastąpiony domyślnym.";
const READ_FAILED = "Nie udało się odczytać pliku.";

function downloadJson(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "planner-plytek.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function App() {
  const { project, dispatch, layout, results, issues, saveError } = useProject();
  const [view, setView] = useState<StageView>("list");
  const [pickedWall, setPickedWall] = useState<WallId>("A");
  const [floorPicked, setFloorPicked] = useState(false);
  const [openStep, setOpenStep] = useState<"room" | "surface" | null>("room");
  const [importError, setImportError] = useState<string | null>(null);
  const [help, setHelp] = useState<HelpSection | null>(null);
  const ids = wallIds(project.shape.kind);
  const wallId = ids.includes(pickedWall) ? pickedWall : ids[0];
  const picked: Picked = floorPicked ? "floor" : wallId;
  const wallSurface =layout.report.walls.find(w => w.id === wallId);

  async function onImport(file: File) {
    let text: string;
    try { text = await file.text(); } catch { setImportError(READ_FAILED); return; }
    const r = importJson(text);
    if (r.ok) { setImportError(null); dispatch({ type: "replace", project: r.project }); }
    else setImportError(r.message);
  }

  return (
    <HelpContext.Provider value={{ open: setHelp }}>
    <div className="app">
      <aside className="form" aria-label="Dane pomieszczenia">
        <div className="pin">
          <Header
            currency={project.currency}
            onCurrency={currency => dispatch({ type: "setCurrency", currency })}
            errors={[importError, saveError].filter((m): m is string => m !== null)}
            onImport={onImport}
            onExport={() => downloadJson(exportJson(project))}
            onNew={() => { if (window.confirm(NEW_PROJECT_PROMPT)) { setImportError(null); dispatch({ type: "reset" }); } }} />
          <PlanSketch project={project} selected={picked} dispatch={dispatch}
            onSelect={id => {
              if (id === "floor") setFloorPicked(true);
              else { setPickedWall(id); setFloorPicked(false); }
              setOpenStep("surface");
            }} />
        </div>
        <RoomStep project={project} issues={issues} dispatch={dispatch}
          open={openStep === "room"} onToggle={() => setOpenStep(o => o === "room" ? null : "room")} />
        <SurfaceStep project={project} issues={issues} layout={layout} picked={picked} dispatch={dispatch}
          open={openStep === "surface"} onToggle={() => setOpenStep(o => o === "surface" ? null : "surface")} />
      </aside>
      <main className="stage">
        <Stage view={view} onView={setView}>
          {view === "list" ? <ListView report={layout.report} />
            : view === "cost" ? <CostView project={project} results={results} />
            : view === "wall" ? (wallSurface
              ? <WallElevation wall={wallSurface} layout={layout.walls[wallId]} roomHeight={project.shape.roomHeight}
                  tiles={project.wallTiles} wallColor={project.wallColor} />
              : <div className="caption">Popraw wymiary pomieszczenia, żeby zobaczyć ścianę.</div>)
            : view === "floor" ? <FloorPlan shape={project.shape} layout={layout.floor} tiles={project.floorTiles} />
            : <Scene3D project={project} layout={layout} selected={wallId} />}
        </Stage>
        <ResultCards project={project} results={results} />
      </main>
      {help && <HelpArticle section={help} onClose={() => setHelp(null)} />}
    </div>
    </HelpContext.Provider>
  );
}

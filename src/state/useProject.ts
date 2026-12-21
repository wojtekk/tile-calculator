import { useEffect, useMemo, useReducer, useState } from "react";
import { detectCurrency } from "../config/currencies";
import { defaultProject } from "../engine/defaults";
import { computeLayout, computeResults } from "../engine/results";
import { loadProject, saveProject } from "./storage";
import { reducer } from "./reducer";

export const QUOTA_MESSAGE =
  "Projekt nie mieści się w pamięci przeglądarki. Wyeksportuj go do pliku JSON albo wgraj mniejsze zdjęcie płytki.";
export const SAVE_FAILED_MESSAGE =
  "Nie udało się zapisać projektu w pamięci przeglądarki. Wyeksportuj go do pliku JSON.";

export function useProject() {
  const [project, dispatch] = useReducer(reducer, undefined, () => loadProject() ?? defaultProject(detectCurrency(typeof navigator === "undefined" ? [] : navigator.languages ?? [])));
  const layout = useMemo(() => computeLayout(project), [project]);
  const results = useMemo(() => computeResults(project, layout), [project, layout]);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const r = saveProject(project);
    setSaveError(r.ok ? null : r.reason === "quota" ? QUOTA_MESSAGE : SAVE_FAILED_MESSAGE);
  }, [project]);

  return { project, dispatch, layout, results, issues: layout.issues, saveError };
}

import { useEffect, useMemo, useReducer, useState } from "react";
import { detectCurrency } from "../config/currencies";
import { defaultProject } from "../engine/defaults";
import type { Msg } from "../engine/types";
import { computeLayout, computeResults } from "../engine/results";
import { loadProject, saveProject } from "./storage";
import { reducer } from "./reducer";

const QUOTA_MSG: Msg = { key: "errors.storageQuota" };
const SAVE_FAILED_MSG: Msg = { key: "errors.storageFailed" };

export function useProject() {
  const [project, dispatch] = useReducer(reducer, undefined, () => loadProject() ?? defaultProject(detectCurrency(typeof navigator === "undefined" ? [] : navigator.languages ?? [])));
  const layout = useMemo(() => computeLayout(project), [project]);
  const results = useMemo(() => computeResults(project, layout), [project, layout]);
  const [saveError, setSaveError] = useState<Msg | null>(null);

  useEffect(() => {
    const r = saveProject(project);
    setSaveError(r.ok ? null : r.reason === "quota" ? QUOTA_MSG : SAVE_FAILED_MSG);
  }, [project]);

  return { project, dispatch, layout, results, issues: layout.issues, saveError };
}

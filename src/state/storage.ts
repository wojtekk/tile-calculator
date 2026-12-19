import type { Project } from "../engine/types";
import { parseProject } from "./schema";

export const STORAGE_KEY = "planner-plytek/project";
const NOT_A_PROJECT = "To nie jest plik projektu Plannera płytek.";

export type SaveResult = { ok: true } | { ok: false; reason: "quota" | "unknown" };

export function saveProject(p: Project, storage?: Storage): SaveResult {
  try {
    (storage ?? localStorage).setItem(STORAGE_KEY, JSON.stringify(p));
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e instanceof DOMException && e.name === "QuotaExceededError" ? "quota" : "unknown" };
  }
}

export function loadProject(storage?: Storage): Project | null {
  try {
    const raw = (storage ?? localStorage).getItem(STORAGE_KEY);
    return raw === null ? null : parseProject(JSON.parse(raw));
  } catch {
    return null;
  }
}

export const exportJson = (p: Project): string =>
  JSON.stringify({ app: "planner-plytek", version: 1, project: p }, null, 2);

export function importJson(text: string): { ok: true; project: Project } | { ok: false; message: string } {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, message: NOT_A_PROJECT }; }
  if (typeof data !== "object" || data === null) return { ok: false, message: NOT_A_PROJECT };
  const d = data as { app?: unknown; version?: unknown; project?: unknown };
  if (d.app !== "planner-plytek") return { ok: false, message: NOT_A_PROJECT };
  if (typeof d.version === "number" && d.version > 1)
    return { ok: false, message: `Plik pochodzi z nowszej wersji aplikacji (wersja ${d.version}).` };
  const project = d.version === 1 ? parseProject(d.project) : null;
  return project ? { ok: true, project } : { ok: false, message: NOT_A_PROJECT };
}

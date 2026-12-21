export type LocaleFile = { name: string; translation: Record<string, string> };

declare global {
  interface Window {
    PLANNER_LOCALES?: Record<string, LocaleFile>;
  }
}

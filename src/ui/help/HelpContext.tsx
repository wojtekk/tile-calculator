import { createContext, useContext } from "react";

export type HelpSection = "top" | "options" | "results";

interface HelpApi { open(section: HelpSection): void }

/** Default is a no-op, so components with a help icon also render fine outside the App (tests). */
export const HelpContext = createContext<HelpApi>({ open: () => {} });

export const useHelp = () => useContext(HelpContext);

/** Round "?" button. preventDefault keeps it from toggling a surrounding <summary>. */
export function HelpButton({ section, label }: { section: HelpSection; label: string }) {
  const { open } = useHelp();
  return (
    <button type="button" className="help-btn" aria-label={label} title={label}
      onClick={e => { e.preventDefault(); e.stopPropagation(); open(section); }}>?</button>
  );
}

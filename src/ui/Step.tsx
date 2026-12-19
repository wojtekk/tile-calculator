import type { ReactNode } from "react";

/** Accordion state a parent passes down; sections render open unless it says otherwise. */
export interface StepFold { open?: boolean; onToggle?(): void }

interface Props extends StepFold {
  n: number; title: string;
  /** One line shown in the header while the section is collapsed. */
  summary?: string;
  children: ReactNode;
}

/** A panel section whose header toggles its body; a collapsed header keeps a one-line summary. */
export function Step({ n, title, summary, open = true, onToggle, children }: Props) {
  return (
    <section className={open ? "step" : "step collapsed"}>
      <h2>
        <button type="button" className="step-toggle" aria-expanded={open} onClick={onToggle}>
          <span className="n">{n}</span>{title}
          {!open && summary && <span className="sum">{summary}</span>}
          <span className="chev" aria-hidden="true">{open ? "▴" : "▾"}</span>
        </button>
      </h2>
      {open && children}
    </section>
  );
}

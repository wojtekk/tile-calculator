import { useEffect, useState, type ReactNode } from "react";

/** Keep in sync with the .step-body animation duration in styles.css. */
const FOLD_MS = 180;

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
  // A closing body stays mounted until its fold animation ends.
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) { setMounted(true); return; }
    const t = setTimeout(() => setMounted(false), FOLD_MS);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <section className={open ? "step" : "step collapsed"}>
      <h2>
        <button type="button" className="step-toggle" aria-expanded={open} onClick={onToggle}>
          <span className="n">{n}</span>{title}
          {!open && summary && <span className="sum">{summary}</span>}
          <span className="chev" aria-hidden="true">{open ? "▴" : "▾"}</span>
        </button>
      </h2>
      {(open || mounted) && (
        <div className={open ? "step-body" : "step-body closing"}><div className="step-inner">{children}</div></div>
      )}
    </section>
  );
}

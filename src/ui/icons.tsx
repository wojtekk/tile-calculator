export const RotateIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <path d="M13 8a5 5 0 1 1-1.6-3.7" /><path d="M13 2.5v3h-3" />
  </svg>
);

export const UndoIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3.5 3 6.5l3 3" /><path d="M3 6.5h6a3.5 3.5 0 0 1 0 7H6" />
  </svg>
);

export const TrashIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v4.5M9.2 6.5v4.5" />
  </svg>
);

/** Wall-panel icons: one colour (ink), outline only, so they read the same on any button state. */
const INK = "#22272B";

export const DoorIcon = () => (
  <svg viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 20.5h14" />
    <rect x="6" y="2.5" width="10" height="18" rx="1" />
    <circle cx="13.3" cy="12" r="0.6" />
  </svg>
);

export const WindowIcon = () => (
  <svg viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="16" height="13" rx="1" />
    <path d="M11 4v13M3 10.5h16M2 19.5h18" />
  </svg>
);

export const ZoneIcon = () => (
  <svg viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="16" height="14" rx="1" />
    <path d="M3 8.7h16M3 13.3h16M8.3 4v14M13.7 4v14" strokeWidth="1" />
  </svg>
);

const toolbar = { viewBox: "0 0 22 22", "aria-hidden": true, fill: "none", stroke: INK, strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const ImportIcon = () => (
  <svg {...toolbar}><path d="M11 14V3M7 7l4-4 4 4M3.5 14v4.5h15V14" /></svg>
);
export const ExportIcon = () => (
  <svg {...toolbar}><path d="M11 3v11M7 10l4 4 4-4M3.5 14v4.5h15V14" /></svg>
);
export const NewProjectIcon = () => (
  <svg {...toolbar}><path d="M13 3H6a1.5 1.5 0 0 0-1.5 1.5v13A1.5 1.5 0 0 0 6 19h10a1.5 1.5 0 0 0 1.5-1.5V7.5zM13 3v4.5h4.5M11 11v5M8.5 13.5h5" /></svg>
);

export const HelpIcon = () => (
  <svg {...toolbar}><circle cx="11" cy="11" r="8" /><path d="M8.6 8.6a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.2.9-1.2 1.7M11 15.4v.1" /></svg>
);

export const SHAPE_PATHS = { rect: "M4 4h36v26H4z", L: "M4 4h22v12h14v14H4z", T: "M4 4h36v11H28v15H16V15H4z" } as const;

/** Section markers: one colour, outline only. */
export const RoomIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
    <path d="M3.5 3.5h8v5h5v8h-13z" />
  </svg>
);

export const SurfaceIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
    <rect x="3.5" y="3.5" width="13" height="13" rx="1" />
    <path d="M3.5 10h13M10 3.5V10M6.75 10v6.5M13.25 10v6.5" />
  </svg>
);

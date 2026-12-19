import { useId, type ReactNode } from "react";

// Small schematic top-down drawings for the help article. Joints are drawn as lines, cut pieces are hatched.
const FUGA = "#CDD2D1", INK = "#22272B", AKCENT = "#1E3A9E", TILE = "#FFFFFF";

function Svg({ label, children, h = 120 }: { label: string; children: ReactNode; h?: number }) {
  const hatch = "h" + useId().replace(/\W/g, "");
  return (
    <svg viewBox={`0 0 220 ${h}`} role="img" aria-label={label} className="help-diagram" style={{ "--hatch": `url(#${hatch})` } as React.CSSProperties}>
      <defs>
        <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke={AKCENT} strokeWidth="1.5" />
        </pattern>
      </defs>
      {children}
    </svg>
  );
}

const room = (x: number, y: number, w: number, h: number) =>
  <rect x={x} y={y} width={w} height={h} fill={TILE} stroke={INK} strokeWidth="2" />;

function vLines(x0: number, x1: number, y: number, h: number, step: number, from = x0) {
  const out = [];
  for (let x = from; x < x1; x += step) out.push(<line key={x} x1={x} x2={x} y1={y} y2={y + h} stroke={FUGA} strokeWidth="1.5" />);
  return out;
}
function hLines(x: number, w: number, y0: number, y1: number, step: number) {
  const out = [];
  for (let y = y0; y < y1; y += step) out.push(<line key={y} x1={x} x2={x + w} y1={y} y2={y} stroke={FUGA} strokeWidth="1.5" />);
  return out;
}
const door = (x: number, y: number) => <rect x={x} y={y - 2} width="24" height="4" fill={AKCENT} />;
const note = (x: number, y: number, t: string, anchor: "start" | "middle" = "middle") =>
  <text x={x} y={y} fontSize="10" fill={INK} textAnchor={anchor}>{t}</text>;

/** Method "z powierzchni": area divided by tile size, no pieces drawn. */
export function AreaDiagram() {
  return (
    <Svg label="Pole podzielone na równe płytki: liczymy, ile płytek mieści się w powierzchni">
      {room(30, 10, 160, 80)}
      {vLines(30, 190, 10, 80, 20, 50)}{hLines(30, 160, 10, 90, 20).slice(1)}
      {note(110, 108, "powierzchnia ÷ płytka + zapas")}
    </Svg>
  );
}

/** Method "z ułożenia": real layout, the last column is cut. */
export function LayoutDiagram() {
  return (
    <Svg label="Płytki rozłożone na podłodze; przy brzegu płytki są docięte">
      {room(30, 10, 160, 80)}
      <rect x="180" y="10" width="10" height="80" style={{ fill: "var(--hatch)" }} opacity=".55" />
      {vLines(30, 190, 10, 80, 30, 60)}{hLines(30, 160, 10, 90, 20).slice(1)}
      {note(110, 108, "liczymy płytki, które naprawdę leżą")}
    </Svg>
  );
}

/** Offcuts: one tile gives a strip for the left wall and, after the kerf, a strip for the right wall. */
export function OffcutDiagram() {
  return (
    <Svg label="Jedna płytka daje dwa docinki: pasek przy lewej i przy prawej ścianie">
      <rect x="70" y="10" width="80" height="80" fill={TILE} stroke={INK} strokeWidth="2" />
      <rect x="70" y="10" width="30" height="80" style={{ fill: "var(--hatch)" }} opacity=".55" />
      <rect x="106" y="10" width="44" height="80" style={{ fill: "var(--hatch)" }} opacity=".3" />
      <line x1="103" x2="103" y1="6" y2="94" stroke={AKCENT} strokeWidth="2" strokeDasharray="4 3" />
      <text x="64" y="54" fontSize="10" fill={INK} textAnchor="end">lewa ściana</text>
      {note(155, 54, "prawa ściana", "start")}
      {note(110, 110, "rzaz = zapas na cięcie")}
    </Svg>
  );
}

/** doorWall: whole tiles start at the door wall, cuts end up on the far wall. */
export function DoorWallDiagram() {
  return (
    <Svg label="Układanie zaczyna się od ściany z drzwiami: przy drzwiach płytki całe, docinki na przeciwległej ścianie">
      {room(50, 10, 120, 80)}
      <rect x="50" y="10" width="120" height="14" style={{ fill: "var(--hatch)" }} opacity=".55" />
      {[68, 46].map(y => <line key={y} x1="50" x2="170" y1={y} y2={y} stroke={FUGA} strokeWidth="1.5" />)}<line x1="50" x2="170" y1="24" y2="24" stroke={FUGA} strokeWidth="1.5" />{vLines(50, 170, 24, 66, 30, 80)}
      {door(100, 90)}
      {note(110, 108, "drzwi: tu zaczynamy")}
    </Svg>
  );
}

/** viewAxis: a tile (not a joint) is centred on the line of sight from the door. */
export function ViewAxisDiagram() {
  return (
    <Svg label="Środek płytki leży na osi widoku od drzwi, więc wzór jest symetryczny dla patrzącego od wejścia">
      {room(50, 10, 120, 80)}
      {[65, 95, 125, 155].map(x => <line key={x} x1={x} x2={x} y1="10" y2="90" stroke={FUGA} strokeWidth="1.5" />)}
      <line x1="110" x2="110" y1="10" y2="90" stroke={AKCENT} strokeWidth="2" strokeDasharray="5 4" />
      {door(98, 90)}
      {note(110, 108, "oś widoku od drzwi")}
    </Svg>
  );
}

/** noNarrow: shifting the start so that no edge strip is thinner than a third of a tile. */
export function NoNarrowDiagram() {
  return (
    <Svg label="Przed: przy ścianie wąski pasek płytki. Po: start przesunięty, paski po obu stronach szersze niż ⅓ płytki" h={130}>
      {room(10, 10, 90, 60)}
      <rect x="90" y="10" width="10" height="60" style={{ fill: "var(--hatch)" }} opacity=".7" />
      {[50, 90].map(x => <line key={x} x1={x} x2={x} y1="10" y2="70" stroke={FUGA} strokeWidth="1.5" />)}
      {room(120, 10, 90, 60)}
      <rect x="120" y="10" width="20" height="60" style={{ fill: "var(--hatch)" }} opacity=".55" />
      <rect x="180" y="10" width="30" height="60" style={{ fill: "var(--hatch)" }} opacity=".55" />
      {[140, 180].map(x => <line key={x} x1={x} x2={x} y1="10" y2="70" stroke={FUGA} strokeWidth="1.5" />)}
      {note(55, 90, "przed: wąski pasek")}{note(165, 90, "po: szersze paski")}
    </Svg>
  );
}

/** wallsMatchFloor: wall vertical joints continue the floor joints. */
export function WallsMatchFloorDiagram() {
  return (
    <Svg label="Pionowe fugi na ścianie są przedłużeniem fug podłogi">
      <rect x="40" y="10" width="140" height="40" fill={TILE} stroke={INK} strokeWidth="2" />
      {vLines(40, 180, 10, 40, 35)}
      <rect x="40" y="62" width="140" height="40" fill={TILE} stroke={INK} strokeWidth="2" />
      {vLines(40, 180, 62, 40, 35)}
      {[75, 110, 145].map(x => <line key={x} x1={x} x2={x} y1="50" y2="62" stroke={AKCENT} strokeWidth="2" strokeDasharray="3 2" />)}
      {note(30, 33, "ściana", "start")}{note(30, 85, "podłoga", "start")}
    </Svg>
  );
}

# Kalkulator płytek z wizualizacją: plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lokalna aplikacja w przeglądarce, która liczy płytki (m², sztuki, paczki, klej, fuga, koszt) osobno dla ścian i podłogi pomieszczenia w kształcie prostokąta, L albo T. Pokazuje rzuty ścian i podłogi oraz widok 3D.

**Architecture:**
- Czysty silnik obliczeń w `src/engine/` (TypeScript, bez React i Three) zawiera geometrię kształtu, powierzchnie, układy płytek, liczenie kawałków, ościeża, klej i fugę oraz koszty. Jest pokryty testami Vitest.
- Stan projektu trzyma reducer w `src/state/`, z zapisem do `localStorage` i eksportem/importem JSON.
- Interfejs (`src/ui/`) i wizualizacje (`src/viz/`: rzuty SVG, scena Three.js) tylko wywołują silnik. Rzuty, 3D i liczba sztuk używają tych samych wielokątów z `computeLayout`.

**Tech Stack:** Vite, TypeScript (strict), React 19, Three.js (bez `@react-three/fiber`), `polygon-clipping`, Vitest, `vite-plugin-singlefile`.

**Spec:** `docs/superpowers/specs/2026-12-19-kalkulator-plytek-design.md`. Wzorzec wyglądu i tekstów: `docs/mockups/index.html`.

## Global Constraints

- **Język:** interfejs po polsku. Identyfikatory w kodzie po angielsku. Teksty widoczne dla użytkownika kopiuj z makiety (`docs/mockups/index.html`) albo z tego planu, dosłownie.
- **Jednostki:**
  - wymiary w **cm**, z dokładnością do 0,1 cm (`round1`);
  - fuga w **mm**, a w obliczeniach `g = grout / 10` cm;
  - wyniki w m² z dwoma miejscami po przecinku (format `pl-PL`: `19,89`);
  - kwoty w złotych bez groszy.
- **Pola liczbowe** przyjmują przecinek dziesiętny (`59,8`).
- **Kierunki i układy współrzędnych:**
  - Ściany nazywane są literami `A`, `B`, `C`… zgodnie z ruchem wskazówek zegara od lewego górnego narożnika kształtu w położeniu 0°. Obrót nie zmienia liter ani ustawień ścian.
  - Plan podłogi: x w prawo, y w dół.
  - Ściana: x od lewego końca (patrząc z wnętrza; to punkt `a` odcinka), y w górę od podłogi.
  - Regiony do układania płytek: zawsze y w górę, początek w lewym dolnym rogu prostokąta otaczającego.
- **Domyślne wartości** (spec 5.1, 6, 7.3, 7.6):
  - płytka 59,8 × 59,8;
  - fuga 2 mm na ścianach i 3 mm na podłodze;
  - układ prosto, start „od środka”, obrót 0°;
  - zapas 10/15/20 % (prosto/karo/jodełka), stłuczki 5 %;
  - cena 120 zł/m²;
  - grubość 7 mm, klej 5 / 6,5 kg/m², worek 25 kg za 70 zł, fuga 2 kg za 35 zł;
  - kolory: płytka ścienna `#DDDDDD`, płytka podłogowa `#BAB5B4`, obie fugi `#CDD2D1`, ściana `#FFFFFF`.
- **Offline, bez serwera:** `npm run build` daje jeden plik `dist/index.html` (singlefile), który otwiera się dwuklikiem przez `file://`.
- **Silnik** (`src/engine/**`) nie importuje `react`, `react-dom` ani `three`.
- **Pesymistycznie:** nigdy nie zaokrąglamy sztuk w dół. Każdy kawałek o polu powyżej 1 cm² to jedna płytka.
- **Commity:** po każdym zadaniu, ścieżkami: `git add -- <pliki> && git commit -m "<msg>" -- <pliki>`. Treść kończy się linią `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Przecinek i stany pośrednie w polach.** Wpisanie „59,8” albo chwilowo pustego pola nie może wywrócić aplikacji ani wyzerować ustawień. Pole trzyma tekst, a do stanu trafia tylko poprawna liczba. Przejściowa wysokość pomieszczenia „2” w trakcie wpisywania „269” nie może przyciąć wysokości płytek. Testy są w Task 1 (`parseNumber`) i Task 9 (`setRoomHeight`).
2. **Otwór dokładnie na granicy.** Drzwi do wysokości płytek, okno przy końcu ściany albo stykające się otwory są poprawne. Nie powstają fikcyjne kawałki ≤ 1 cm², a nadproże wchodzi do ościeży przy `góra == wysokość płytek`. Testy są w Task 3, 4 i 5.
3. **Przekroczony limit `localStorage`** (duże zdjęcie): pojawia się komunikat, aplikacja działa dalej i stan w pamięci zostaje. Test jest w Task 9.
4. **Jodełka, a potem kwadratowa płytka:** silnik zgłasza problem „Jodełka wymaga płytki prostokątnej.” i nie liczy wyniku tej powierzchni, a UI wyłącza opcję. Testy są w Task 3 i 8.
5. **Mozaika 2 × 2 cm** na domyślnym projekcie: `computeLayout` i `computeResults` kończą się w < 1,5 s (szybka ścieżka dla całych płytek bez przycinania). Test jest w Task 8.

---

## Struktura plików

```
package.json, tsconfig.json, vite.config.ts, index.html, .claude/launch.json (konfiguracja "app")
src/main.tsx, src/App.tsx, src/styles.css
src/engine/
  types.ts        typy projektu (Task 2)
  format.ts       parseNumber, round1, m2, zl, plN (Task 1)
  defaults.ts     defaultProject, defaultTiles, defaultWalls, WASTE_BY_PATTERN (Task 2)
  shape.ts        wallIds, inputDims, outline, wallSegments, neighbours, floorArea, bboxOf (Task 2)
  openings.ts     openingX, newOpening (Task 3)
  validate.ts     validate → Issue[] (Task 3)
  areas.ts        surfaceReport, listRows (Task 4)
  geom.ts         rect, area, intersect, subtract, bbox (Task 5)
  regions.ts      wallRegion, floorRegion (Task 5)
  layout/index.ts layoutTiles, tileDims (Task 5)
  layout/straight.ts, layout/start.ts (Task 5)
  layout/diamond.ts, layout/herringbone.ts (Task 6)
  count.ts        countPieces, narrowPieces (Task 5)
  reveals.ts      revealTiles (Task 7)
  areaMethod.ts, heightHint.ts, chem.ts, cost.ts, results.ts (Task 8)
src/state/  reducer.ts, storage.ts, schema.ts (Task 9), useProject.ts (Task 10)
src/ui/     Header, RoomStep, ShapeSchema, WallsStep, WallPicker, OpeningCard, NumberField, icons (Task 10)
            TilesStep, LookFields, ResultCards, ListView, CostView, Stage (Task 11), PhotoCrop (Task 14)
src/viz/    WallElevation.tsx, FloorPlan.tsx (Task 12), Scene3D.tsx, scene/front.ts, scene/build.ts (Task 13), photo.ts (Task 14)
```
Testy leżą obok kodu (`*.test.ts`).

---

### Task 1: Szkielet projektu i formatowanie

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx` (placeholder „Planner płytek”), `src/engine/format.ts`, `src/engine/format.test.ts`
- Modify: `.claude/launch.json` (dodaj konfigurację `app`: `npm run dev`, port 5173)

**Interfaces:**
- Produces:
  - `parseNumber(text: string): number | null | typeof NaN`. Zwraca `null` dla pustego tekstu, `NaN` dla niepoprawnego, a w pozostałych przypadkach liczbę (akceptuje `,` i `.`, obcina spacje).
  - `round1(v: number): number`.
  - `m2(cm2: number): string`, czyli `"19,89"`.
  - `zl(v: number): string`, czyli `"10 516 zł"`: `toLocaleString("pl-PL", {maximumFractionDigits: 0})` i dopisek `" zł"`.
  - `plN(n: number, one: string, few: string, many: string): string`, sama forma słowa (algorytm jak `plN` w makiecie).

- [ ] **Step 1: Zainicjuj projekt**
  - `npm init -y`.
  - Zależności: `npm i react react-dom three polygon-clipping`.
  - Narzędzia: `npm i -D vite @vitejs/plugin-react typescript vitest @types/react @types/react-dom @types/three vite-plugin-singlefile`.
  - Skrypty: `dev: vite`, `build: tsc --noEmit && vite build`, `test: vitest run`.
  - `vite.config.ts`: `base: './'`, `plugins: [react(), viteSingleFile()]`.
  - `tsconfig`: `strict`, `jsx: react-jsx`, `moduleResolution: bundler`.

- [ ] **Step 2: Napisz test** `src/engine/format.test.ts`

```ts
expect(parseNumber("59,8")).toBe(59.8);
expect(parseNumber(" 232 ")).toBe(232);
expect(parseNumber("")).toBeNull();
expect(parseNumber("2,5,1")).toBeNaN();
expect(round1(179.80000001)).toBe(179.8);
expect(m2(198929)).toBe("19,89");
expect(zl(10516).replace(/\s/g, " ")).toBe("10 516 zł");
expect(["1","22","7","12"].map(n => plN(+n, "paczka", "paczki", "paczek"))).toEqual(["paczka","paczki","paczek","paczek"]);
```

- [ ] **Step 3:** `npx vitest run src/engine/format.test.ts`. Oczekiwane: FAIL (brak modułu).
- [ ] **Step 4:** Zaimplementuj `format.ts`.
- [ ] **Step 5:** Uruchom testy i build. Oczekiwane:
  - `npx vitest run` daje PASS;
  - `npm run build` tworzy `dist/index.html` bez odwołań do `/assets` (`grep -c 'src="/' dist/index.html` → 0).
- [ ] **Step 6:** Commit `chore: szkielet Vite + React + Vitest, formatowanie liczb`.

---

### Task 2: Typy, wartości domyślne i geometria kształtu

**Files:**
- Create: `src/engine/types.ts`, `src/engine/defaults.ts`, `src/engine/shape.ts`
- Test: `src/engine/shape.test.ts`

**Interfaces:**
- Produces: `types.ts` dokładnie tak:

```ts
export type WallId = string;
export type ShapeKind = "rect" | "L" | "T";
export type Rotation = 0 | 90 | 180 | 270;
export type Pt = [number, number];
export type Ring = Pt[];
export type Poly = Ring[];          // [obrys, ...dziury] — format polygon-clipping
export type MultiPoly = Poly[];
export interface Shape { kind: ShapeKind; dims: Record<string, number>; rotation: Rotation; roomHeight: number }
export interface Opening { id: string; type: "door" | "window"; width: number; height: number;
  fromWall: WallId; offset: number; sill: number; revealDepth: number; tiledReveal: boolean }
export interface WallSettings { tiled: boolean; tileHeight: number; openings: Opening[] }
export type Pattern = "straight" | "diamond" | "herringbone";
export type Surface = "wall" | "floor";
export interface Chem { on: boolean; thickness: number; gluePerM2: number; bagKg: number; packKg: number;
  bagPrice: number | null; packPrice: number | null }
export interface Look { tileColor: string; groutColor: string; photo: string | null }
export interface TileSettings { a: number; b: number; grout: number; pattern: Pattern; start: "center" | "corner";
  rotation: 0 | 90; wastePct: number; breakagePct: number; pricePerM2: number | null; perPack: number | null;
  chem: Chem; look: Look }
export interface Project { version: 1; shape: Shape; walls: Record<WallId, WallSettings>;
  wallTiles: TileSettings; floorTiles: TileSettings; wallColor: string }
export interface Segment { id: WallId; a: Pt; b: Pt; length: number; out: Pt }
```
  - `a` to szerokość płytki (poziomo na ścianie, wzdłuż x na podłodze), `b` to wysokość. `rotation: 90` zamienia `a` z `b`.
- Produces: `defaults.ts`:
  - `WASTE_BY_PATTERN = {straight: 10, diamond: 15, herringbone: 20}`.
  - `DEFAULT_DIMS = {rect: {A:320,B:260}, L: {A:178,F:283,C:30,D:127}, T: {A:320,B:260,E:120,D:110,G:100}}`.
  - `defaultTiles(s: Surface): TileSettings`. Wartości z Global Constraints; `perPack: 4` (*moja decyzja: typowa paczka 59,8 × 59,8 = 1,43 m², jak w zewnętrznym kalkulatorze*).
  - `defaultWalls(kind: ShapeKind, tileHeight: number): Record<WallId, WallSettings>`: każda ściana `tiled: true`, bez otworów.
  - `defaultProject(): Project`, dosłownie wg spec 5.1:
    - kształt L, `roomHeight` 269, `tileHeight` 232;
    - na `E`: `{type:"door", width:71, height:206, fromWall:"F", offset:0, sill:0, revealDepth:0, tiledReveal:false}`;
    - na `A`: `{type:"window", width:83, height:71, fromWall:"F", offset:58, sill:161, revealDepth:18, tiledReveal:true}`.
- Produces: `shape.ts`:
  - `wallIds(kind): WallId[]` (4/6/8 liter).
  - `inputDims(kind): {id: WallId; label: string}[]` (etykiety z `DIM_FIELDS` makiety).
  - `outline(shape): Ring`: wielokąt bazowy jak `basePoly()` w makiecie, obrócony o `rotation`, przesunięty do (0,0).
  - `wallSegments(shape): Segment[]`. `length` liczona z `round1`; `out` to zewnętrzna normalna `[dy/len, -dx/len]`.
  - `neighbours(shape, id): [left: WallId, right: WallId]` (poprzednia i następna ściana).
  - `floorArea(shape): number` w cm² (wzór shoelace).
  - `bboxOf(ring): {minX, minY, maxX, maxY, w, h}`.

- [ ] **Step 1: Napisz testy**

```ts
const len = (s: Shape) => Object.fromEntries(wallSegments(s).map(w => [w.id, w.length]));
const mk = (kind, rotation = 0) => ({ kind, dims: DEFAULT_DIMS[kind], rotation, roomHeight: 269 });
test("rect", () => expect(len(mk("rect"))).toEqual({ A:320, B:260, C:320, D:260 }));
test("L domyślne", () => expect(len(mk("L"))).toEqual({ A:178, B:156, C:30, D:127, E:148, F:283 }));
test("T", () => expect(len(mk("T"))).toEqual({ A:320, B:260, C:100, D:110, E:120, F:110, G:100, H:260 }));
test("pola", () => expect([floorArea(mk("rect")), floorArea(mk("L")), floorArea(mk("T"))]).toEqual([83200, 46564, 96400]));
test("obrót zachowuje długości i zamienia obrys", () => {
  expect(len(mk("L", 90))).toEqual(len(mk("L")));
  expect(bboxOf(outline(mk("L", 90)))).toMatchObject({ w: 283, h: 178 });
});
test("sąsiedzi", () => expect(neighbours(mk("L"), "A")).toEqual(["F", "B"]));
test("domyślny projekt", () => {
  const p = defaultProject();
  expect(p.walls.E.openings[0]).toMatchObject({ type: "door", width: 71, height: 206 });
  expect(Object.values(p.walls).every(w => w.tileHeight === 232)).toBe(true);
});
```

- [ ] **Step 2:** `npx vitest run src/engine/shape.test.ts`. Oczekiwane: FAIL.
- [ ] **Step 3:** Zaimplementuj `types.ts`, `defaults.ts` i `shape.ts`.
- [ ] **Step 4:** `npx vitest run`. Oczekiwane: PASS.
- [ ] **Step 5:** Commit `feat(engine): model pomieszczenia i geometria kształtów`.

---

### Task 3: Położenie otworów i walidacja

**Files:**
- Create: `src/engine/openings.ts`, `src/engine/validate.ts`
- Test: `src/engine/validate.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `wallSegments`, `neighbours`, `wallIds` (Task 2).
- Produces: `openingX(o: Opening, wallLength: number, left: WallId): number`. Jeśli `o.fromWall === left`, zwraca `o.offset`; w przeciwnym razie `wallLength − width − offset`.
- Produces: `newOpening(type, left: WallId): Opening` (*moja decyzja*):
  - drzwi: 80 × 200, `sill` 0, `tiledReveal: false`;
  - okno: 90 × 120, `sill` 90, `tiledReveal: true`;
  - oba: `offset` 0, `revealDepth` 0, `fromWall: left`, `id` przez `crypto.randomUUID()`.
- Produces: `Issue = {scope: "shape" | "wall" | "tiles"; surface?: Surface; wallId?: WallId; openingId?: string; field?: string; message: string}` oraz `validate(p: Project): Issue[]`. Komunikaty dosłownie:
  - wymiar ≤ 0: `"Wymiar musi być większy od zera."`;
  - L: `C ≥ A` albo `D ≥ F` daje `"Wcięcie musi być mniejsze od obrysu."`;
  - T: `G + E ≥ A` albo `G ≤ 0` daje `"Trzon musi mieścić się w belce."`;
  - `tileHeight > roomHeight`: `"Wysokość płytek nie może przekraczać wysokości pomieszczenia."`;
  - otwór z `x < 0`, `x + width > length`, `sill + height > roomHeight` albo wymiarem ≤ 0: `"Otwór wychodzi poza ścianę."`;
  - nachodzenie (przecięcie prostokątów o dodatnim polu; samo stykanie jest poprawne): `"Otwory na tej ścianie nachodzą na siebie."`, przy obu otworach;
  - jodełka z `a === b`: `{scope:"tiles", surface, message: "Jodełka wymaga płytki prostokątnej."}`;
  - wymiar płytki ≤ 0 albo fuga < 0: `"Wymiar musi być większy od zera."` z `scope:"tiles"`.

- [ ] **Step 1: Napisz testy**
  - Domyślny projekt: `validate` zwraca `[]`, `openingX` okna = 58, `openingX` drzwi = 148 − 71 − 0 = 77.
  - Okno 83 szer. z `offset` 100 na ścianie A (178) daje issue „Otwór wychodzi poza ścianę.” z `wallId:"A"`.
  - Dwa okna na A: `x` 0–83 i 50–100 dają 2 issues o nachodzeniu.
  - **Review Focus 2:** okna 0–83 i 83–150 (stykają się) oraz okno do samego końca ściany (`x + width === length`) dają `[]`.
  - L z `C: 178` daje issue o wcięciu; T z `G: 250` daje issue o trzonie.
  - **Review Focus 4:** `wallTiles.pattern = "herringbone"` przy 59,8 × 59,8 daje issue `scope:"tiles", surface:"wall"`.
- [ ] **Step 2:** `npx vitest run src/engine/validate.test.ts`. Oczekiwane: FAIL.
- [ ] **Step 3:** Zaimplementuj `openings.ts` i `validate.ts`.
- [ ] **Step 4:** `npx vitest run`. Oczekiwane: PASS.
- [ ] **Step 5:** Commit `feat(engine): otwory i walidacja danych`.

---

### Task 4: Powierzchnie do pokrycia i lista powierzchni (spec 7.1, 7.5)

**Files:**
- Create: `src/engine/areas.ts`
- Test: `src/engine/areas.test.ts`

**Interfaces:**
- Consumes: `wallSegments`, `neighbours`, `floorArea`, `bboxOf`, `openingX`.
- Produces:

```ts
export interface RevealStrip { openingId: string; kind: "side" | "top" | "sill"; length: number; depth: number }
export interface OpeningCut { openingId: string; type: "door" | "window"; x: number; sill: number; width: number; height: number; area: number }
export interface WallSurface { id: WallId; length: number; tiled: boolean; tileHeight: number; gross: number;
  cuts: OpeningCut[]; strips: RevealStrip[]; revealArea: number; net: number }
export interface SurfaceReport { walls: WallSurface[]; wallsNet: number; floor: number; floorBox: { w: number; h: number } }
export interface ListRow { kind: "wall" | "sub" | "off" | "sum"; name: string; size: string; area: string }
export function surfaceReport(p: Project): SurfaceReport;
export function listRows(r: SurfaceReport): ListRow[];
```
- Reguły z 7.1:
  - `OpeningCut.height` to część otworu poniżej `tileHeight`. Otwór całkowicie powyżej nie daje wycięcia.
  - Pasy ościeży powstają tylko przy `tiled && tiledReveal && revealDepth > 0`:
    - 2 × `side` o długości = wysokość części poniżej `tileHeight`;
    - `sill` (tylko okno), gdy `sill < tileHeight`;
    - `top`, gdy `sill + height ≤ tileHeight`.
  - Ściana z `tiled: false` ma `net = 0`.
- Teksty `listRows` jak `surfaceRows()` w makiecie:
  - `"Ściana A"`, `"178 × 232"`, `"− okno"`, `"83 × 71"`, `"+ ościeże (okno)"`;
  - rozpisanie pasów `"2 × 71 × 18 + 83 × 18 + 83 × 18"`;
  - `"netto"`, wiersz `off` `"bez płytek"`;
  - na końcu `"Ściany razem"`, `"Podłoga"` z rozmiarem `"178 × 283 (obrys)"` i `"Razem"`.

- [ ] **Step 1: Napisz testy**
  - Domyślny projekt:
    - `wallsNet === 198929`, `floor === 46564`;
    - ściana A: `gross 41296`, `cuts[0].area 5893`, `revealArea 5544`, `net 40947`;
    - ściana E: `cuts[0].area 14626`, `strips []`.
  - Ściana 300 × 200 (`tileHeight`), okno 100 × 120, `sill` 100, ościeże 15: `cuts[0].height 100`, `strips` = 2 × side 100, sill 100, bez top, `revealArea 4500`.
  - **Review Focus 2:** okno z górą dokładnie na `tileHeight` ma pas `top`; z górą 0,1 cm wyżej już go nie ma.
  - Drzwi 80 × 200 na ścianie 300 × 240: `net = 72000 − 16000`.
  - `listRows(domyślny)` zawiera `{kind:"sub", name:"+ ościeże (okno)", size:"2 × 71 × 18 + 83 × 18 + 83 × 18", area:"+0,55"}`. Ostatni wiersz to `{kind:"sum", name:"Razem", area:"24,55"}`.
- [ ] **Step 2:** `npx vitest run src/engine/areas.test.ts`. Oczekiwane: FAIL.
- [ ] **Step 3:** Zaimplementuj `areas.ts`.
- [ ] **Step 4:** `npx vitest run`. Oczekiwane: PASS.
- [ ] **Step 5:** Commit `feat(engine): powierzchnie netto ścian, ościeży i podłogi`.

---

### Task 5: Wielokąty, układ prosty i liczenie kawałków (spec 6, 7.2 kroki 1–3)

**Files:**
- Create: `src/engine/geom.ts`, `src/engine/regions.ts`, `src/engine/layout/start.ts`, `src/engine/layout/straight.ts`, `src/engine/layout/index.ts`, `src/engine/count.ts`
- Test: `src/engine/count.test.ts`

**Interfaces:**
- Consumes: `WallSurface` (Task 4), `outline`, `bboxOf`.
- Produces: `geom.ts`:
  - `rect(x, y, w, h): Poly`;
  - `area(g: Poly | MultiPoly): number`;
  - `intersect(a: MultiPoly | Poly, b: Poly): MultiPoly`;
  - `subtract(a: Poly, holes: Poly[]): MultiPoly`;
  - `bbox(g): {minX, minY, maxX, maxY, w, h}`.
  - Wszystko przez `polygon-clipping`.
- Produces: `regions.ts`:
  - `wallRegion(w: WallSurface): MultiPoly`: `rect(0, 0, length, tileHeight)` minus wycięcia otworów.
  - `floorRegion(shape): MultiPoly`: obrys z `y' = bbox.h − y`, czyli y w górę.
- Produces: `layout/index.ts`:
  - `tileDims(t): {w, h, g}`: `w = rotation 0 ? a : b`, `g = grout / 10`.
  - `layoutTiles(region: MultiPoly, t: TileSettings, surface: Surface): Poly[]`, dyspozytor po `t.pattern`. W tym zadaniu tylko `straight`; karo i jodełka dochodzą w Task 6.
- Produces: `layout/start.ts`: `axisOrigin(min: number, len: number, size: number, g: number, mode: "center" | "corner"): number`. Zwraca położenie lewej/dolnej krawędzi jednej płytki na osi. Algorytm (spec 6):

```ts
// corner: min
// center: c = min + len/2; dwa warianty: tile-middle x0 = c - size/2, joint x0 = c + g/2.
// Dla każdego wariantu policz szerokość skrajnych kawałków po obu stronach
// (edge(x0) = ((x0 - min) mod (size+g)) itd.) i wybierz wariant o większym min(lewy, prawy);
// remis → tile-middle.
```
- Na ścianach „od środka” poziomo stosujemy `center`, a pionowo zawsze `corner` (od podłogi). Na podłodze `center` działa w obu osiach, względem bboxa regionu.
- Produces: `layout/straight.ts`: `straightTiles(box, w, h, g, origin: Pt): Poly[]`. Siatka prostokątów pokrywająca `box`.
- Produces: `count.ts`:

```ts
export interface Piece { poly: Poly; area: number; whole: boolean; tile: number }
export function countPieces(region: MultiPoly, tiles: Poly[], tileArea: number): { pieces: Piece[]; whole: number; cut: number };
export function narrowPieces(pieces: Piece[], w: number, h: number): Piece[];
```
- Reguły liczenia:
  - Każdy wielokąt wyniku przecięcia z polem > 1 cm² to osobny `Piece`.
  - `whole`, gdy `area ≥ tileArea − 0.01`.
  - **Szybka ścieżka** (Review Focus 5): płytka, której bbox leży w bboxie regionu i nie przecina bboxa żadnej dziury ani wcięcia (dla regionu będącego jednym prostokątem z dziurami), jest cała bez wywołania `intersect`.
  - `narrowPieces`: docinany kawałek, którego bbox ma `w' < w/3` albo `h' < h/3` (ostro mniejsze).

- [ ] **Step 1: Napisz testy** (pomocnik `wall(len, h, openings)` buduje `WallSurface`)

```ts
const t = (a, b, grout, start = "corner") => ({ ...defaultTiles("wall"), a, b, grout, start });
const run = (len, h, tt, openings = []) => { const r = wallRegion(wall(len, h, openings)); const { w, h: th } = tileDims(tt);
  return countPieces(r, layoutTiles(r, tt, "wall"), w * th); };
test("300×240, 30×60, fuga 0", () => expect(run(300, 240, t(30, 60, 0))).toMatchObject({ whole: 40, cut: 0 }));
test("fuga 2 mm", () => expect(run(300, 240, t(30, 60, 2))).toMatchObject({ whole: 27, cut: 13 }));
test("drzwi 80×200 od x=30", () => { const r = run(300, 240, t(30, 60, 0), [door(30, 80, 200)]);
  expect(r.pieces.length).toBe(34); expect(r).toMatchObject({ whole: 28, cut: 6 }); });
test("środek: 310 cm → wariant w fudze", () => { const r = run(310, 60, t(60, 60, 0, "center"));
  expect(r.pieces.length).toBe(6); expect(r.cut).toBe(2); });
test("narożnik: 310 cm → wąski pasek 10 cm", () => { const r = run(310, 60, t(60, 60, 0));
  expect(narrowPieces(r.pieces, 60, 60)).toHaveLength(1); });
test("podłoga 120×120 od środka → 4 całe", () => { /* floorRegion z rect 120×120, defaultTiles("floor") a=b=60 grout 0 */ });
test("Review Focus 2: drzwi 60×240 przy lewej krawędzi → 32 całe, 0 docinek", () =>
  expect(run(300, 240, t(30, 60, 0), [door(0, 60, 240)])).toMatchObject({ whole: 32, cut: 0 }));
```

- [ ] **Step 2:** `npx vitest run src/engine/count.test.ts`. Oczekiwane: FAIL.
- [ ] **Step 3:** Zaimplementuj `geom.ts`, `regions.ts`, `start.ts`, `straight.ts`, `layout/index.ts` i `count.ts`.
- [ ] **Step 4:** `npx vitest run`. Oczekiwane: PASS.
- [ ] **Step 5:** Commit `feat(engine): układ prosty i liczenie płytek z ułożenia`.

---

### Task 6: Karo i jodełka

**Files:**
- Create: `src/engine/layout/diamond.ts`, `src/engine/layout/herringbone.ts`
- Modify: `src/engine/layout/index.ts` (gałęzie `diamond` i `herringbone`)
- Test: `src/engine/patterns.test.ts`

**Interfaces:**
- Consumes: `straightTiles`, `geom.ts`, `countPieces`.
- Produces: `diamondTiles(box, w, h, g, pivot: Pt): Poly[]`. Siatka prosta obrócona o 45° wokół `pivot`, pokrywająca `box`. `pivot` to środek bboxa przy `center` (wierzchołek rombu w środku) i lewy dolny róg przy `corner`.
- Produces: `herringboneTiles(box, L, S, g, pivot: Pt, axis: "x" | "y"): Poly[]`. Klasyczna jodełka: prostokąty `L × S` pod ±45° do osi wzoru, w parach pod kątem 90°. Punkt styku pary leży w `pivot`. Konstrukcja geometrii należy do implementującego (spec 13), byle przeszła testy.
- Oś wzoru (spec 6):
  - na ścianach `y`, przy `rotation 90` zmienia się na `x`;
  - na podłodze wzdłuż dłuższego boku bboxa, przy `rotation 90` wzdłuż krótszego.
- Bez wyboru wariantu środka.

- [ ] **Step 1: Napisz testy** (region 300 × 240, fuga 0)
  - Karo 30 × 30 od środka:
    - `|Σ area(pieces) − 72000| < 1`;
    - `pieces.length ≥ 80` (metoda z powierzchni bez zapasu: `ceil(72000 / 900)`).
  - Jodełka 15 × 60:
    - `|Σ area − 72000| < 1`, `pieces.length ≥ 80`;
    - każda wygenerowana płytka to czworokąt o bokach 15 i 60 (±1e-6) i kątach 90°;
    - żadne dwie płytki nie nachodzą na siebie: suma pól przecięć par sąsiednich < 1e-6.
  - `herringboneTiles(…, "y")` to zbiór `herringboneTiles(…, "x")` obrócony o 90° wokół `pivot`. Porównaj posortowane środki ciężkości, tolerancja 1e-6.
- [ ] **Step 2:** `npx vitest run src/engine/patterns.test.ts`. Oczekiwane: FAIL.
- [ ] **Step 3:** Zaimplementuj `diamond.ts` i `herringbone.ts`, a potem podłącz je w `layoutTiles`.
- [ ] **Step 4:** `npx vitest run`. Oczekiwane: PASS.
- [ ] **Step 5:** Commit `feat(engine): układy karo i jodełka`.

---

### Task 7: Płytki na ościeża (spec 7.2 krok 4)

**Files:**
- Create: `src/engine/reveals.ts`
- Test: `src/engine/reveals.test.ts`

**Interfaces:**
- Consumes: `RevealStrip` (Task 4), `straightTiles` i `countPieces` (Task 5).
- Produces: `revealTiles(strips: RevealStrip[], a: number, b: number, groutMm: number): number`. Wynik dotyczy jednej ściany.
- Oznaczenia: `L = max(a, b)`, `S = min(a, b)`, `g = groutMm / 10`.
- Wariant A, możliwy przy `d ≤ S`: `kA = floor((S + g) / (d + g))` pasków o długości `L` z jednej płytki.
- Wariant B, możliwy przy `d ≤ L`: `kB = floor((L + g) / (d + g))` pasków o długości `S`.
- Dla wariantu: liczba pasków = Σ `ceil(length / (dł. paska + g))`, a płytki = `ceil(paski / k)`, zaokrąglane raz na ścianę. Wybieramy wariant z mniejszą liczbą płytek.
- Pas z `d > L` liczymy osobno: region `rect(0, 0, length, d)`, układ prosty od narożnika, `countPieces`. Ta liczba dochodzi do sumy.
- Pasy grupujemy po głębokości `d`: wzory A/B stosujemy osobno dla każdej głębokości na ścianie.

- [ ] **Step 1: Napisz testy**

```ts
const s = (length, depth, kind = "side") => ({ openingId: "o", kind, length, depth });
test("okno domyślne → 3 płytki", () =>
  expect(revealTiles([s(71,18), s(71,18), s(83,18,"top"), s(83,18,"sill")], 59.8, 59.8, 2)).toBe(3));
test("wariant B wygrywa", () => expect(revealTiles([s(170, 20)], 30, 60, 0)).toBe(2));
test("tylko B (d > S)", () => expect(revealTiles([s(170, 40)], 30, 60, 0)).toBe(6));
test("d > L → układ prosty", () => expect(revealTiles([s(170, 70)], 30, 60, 0)).toBe(12));
test("brak pasów", () => expect(revealTiles([], 59.8, 59.8, 2)).toBe(0));
```

- [ ] **Step 2:** `npx vitest run src/engine/reveals.test.ts`. Oczekiwane: FAIL.
- [ ] **Step 3:** Zaimplementuj `reveals.ts`.
- [ ] **Step 4:** `npx vitest run`. Oczekiwane: PASS.
- [ ] **Step 5:** Commit `feat(engine): płytki na ościeża (warianty A/B)`.

---

### Task 8: Metoda z powierzchni, podpowiedź wysokości, klej i fuga, zakup, koszty, wynik

**Files:**
- Create: `src/engine/areaMethod.ts`, `src/engine/heightHint.ts`, `src/engine/chem.ts`, `src/engine/cost.ts`, `src/engine/results.ts`
- Test: `src/engine/calc.test.ts`, `src/engine/results.test.ts`

**Interfaces:**
- Consumes: wszystko z Task 2–7.
- Produces:

```ts
areaMethod(netCm2: number, t: TileSettings): number           // ceil(net·(1+waste/100)/((a+g)(b+g)))
type HeightHint = { kind: "whole"; rows: number } | { kind: "cut"; strip: number; down: number; up: number | null } | null;
heightHint(tileHeight: number, roomHeight: number, t: TileSettings): HeightHint
chem(netCm2: number, t: TileSettings, margin = 1.1): { glueKg: number; groutPerM2: number; groutKg: number; bags: number; packs: number }
buy(pcs: number, t: TileSettings): { packs: number | null; m2: number }
interface CostRow { label: "Płytki" | "Klej" | "Fuga"; qty: string; price: string; value: number | null }
interface CostSection { surface: Surface; title: "Ściany" | "Podłoga"; rows: CostRow[]; total: number }
costTable(r: Results, p: Project): { sections: CostSection[]; total: number }
interface SurfaceLayout { region: MultiPoly; pieces: Piece[]; narrow: Piece[]; tiles: Poly[] }
interface Layout { walls: Record<WallId, SurfaceLayout>; floor: SurfaceLayout | null; report: SurfaceReport; issues: Issue[] }
computeLayout(p: Project): Layout
type SurfaceResult = { ok: true; netCm2: number; whole: number; cut: number; revealTiles: number; layoutSum: number;
  layoutTotal: number; areaPcs: number; diffPcs: number; diffPct: number; buy: ReturnType<typeof buy>;
  chem: ReturnType<typeof chem> | null; narrow: number; warnings: string[] } | { ok: false; issues: Issue[] }
type Results = { walls: SurfaceResult; floor: SurfaceResult }
computeResults(p: Project, layout: Layout): Results
```
- Reguły:
  - **`heightHint`** (algorytm `suggestHeight()` z makiety, z `round1` zamiast `Math.round`):
    - `row = h + g`, gdzie `h` to wysokość płytki po obrocie;
    - `n = floor((H + g) / row)`, `rest = H − n·row`;
    - `rest < 1` daje `whole`;
    - w przeciwnym razie `down = n·row − g` i `up = (n+1)·row − g`; `up` = `null`, gdy przekracza `roomHeight`;
    - dla karo i jodełki zwraca `null`.
  - **`chem`** (spec 7.6):
    - klej `= m²·gluePerM2·margin`;
    - fuga `= m²·(A+B)/(A·B)·C·D·1.6·margin`, wszystko w mm;
    - `bags = ceil(glueKg / bagKg)`, `packs = ceil(groutKg / packKg)`.
  - **`buy`:** `m2 = (packs ? packs·perPack : pcs)·a·b/1e4`.
  - **`computeResults`:**
    - `layoutSum = Σ pieces + revealTiles` po ścianach z `tiled`;
    - `layoutTotal = ceil(layoutSum·(1 + breakagePct/100))`;
    - `diffPcs = layoutTotal − areaPcs`, `diffPct = diffPcs / areaPcs · 100`.
    - Issues ze `scope "shape"` blokują obie powierzchnie. Issues ze `scope "wall"` blokują tylko ściany. Issues ze `scope "tiles"` blokują swoją powierzchnię.
    - `warnings` przy wąskich paskach (tylko układ prosty): `"Wąskie paski przy krawędzi (n). Spróbuj zmienić punkt startowy."`.
  - **`costTable`:** wartość wiersza = `Math.round(ilość·cena)`. Pozycja bez ceny (`null` albo 0) dostaje `value: null` i nie wchodzi do sumy. Wiersze Klej i Fuga pojawiają się tylko przy `chem.on`. Teksty ilości jak `drawCost()` w makiecie: `"22 paczki · 62,94 m²"`, `"5 worków po 25 kg"`, `"1 opakowanie po 2 kg"`. Teksty cen: `"120 zł/m²"`, `"70 zł/worek"`, `"35 zł/op."`.

- [ ] **Step 1: Napisz testy** `calc.test.ts`

```ts
const W = defaultTiles("wall"), F = defaultTiles("floor");
expect(areaMethod(198929, W)).toBe(61);
expect(areaMethod(46564, F)).toBe(15);
expect(heightHint(232, 269, W)).toEqual({ kind: "cut", strip: 52, down: 179.8, up: 239.8 });
expect(heightHint(239.8, 269, W)).toEqual({ kind: "whole", rows: 4 });
expect(heightHint(260, 269, W)).toMatchObject({ up: null });
expect(heightHint(232, 269, { ...W, pattern: "diamond" })).toBeNull();
const c = chem(198929, W);
expect(c.glueKg).toBeCloseTo(109.4, 1); expect(c.bags).toBe(5);
expect(c.groutPerM2).toBeCloseTo(0.075, 3); expect(c.groutKg).toBeCloseTo(1.64, 2); expect(c.packs).toBe(1);
const ext = chem(247800, { ...W, a: 60, b: 60, chem: { ...W.chem, thickness: 8, gluePerM2: 3.5 } }, 1);
expect(ext.groutKg).toBeCloseTo(2.1, 1); expect(Math.round(ext.glueKg)).toBe(87);
expect(buy(172, { ...W, perPack: 8 })).toEqual({ packs: 22, m2: expect.closeTo(62.94, 2) });
expect(buy(73, W)).toEqual({ packs: 19, m2: expect.closeTo(27.18, 2) });
expect(buy(10, { ...W, perPack: null }).packs).toBeNull();
```
  - Dla `costTable` zbuduj `Results` ręcznie (`layoutTotal` 172, `perPack` 8 na ścianach; podłoga z `pricePerM2: null`). Oczekiwane:
    - wiersze ścian 7553, 350, 35, `total` 7938;
    - wiersz Płytki podłogi ma `value null`;
    - `total` całości = 7938 + 140 + 35.
- [ ] **Step 2: Napisz testy** `results.test.ts`
  - Domyślny projekt:
    - `walls.ok` i `walls.netCm2 === 198929`;
    - `walls.revealTiles === 3`;
    - `walls.layoutSum === walls.whole + walls.cut + 3`;
    - `walls.layoutTotal === Math.ceil(walls.layoutSum * 1.05)`;
    - `walls.layoutTotal ≥ areaMethod(198929, {...W, wastePct: 0})`;
    - `floor.ok` i `floor.netCm2 === 46564`.
  - Okno wychodzące poza ścianę A daje `walls.ok === false` przy `floor.ok === true`.
  - **Review Focus 4:** jodełka i 59,8 × 59,8 na ścianach dają `walls.ok === false`, a w issues jest `"Jodełka wymaga płytki prostokątnej."`.
  - **Review Focus 5:** mozaika 2 × 2 cm, fuga 2 mm, na ścianach i podłodze domyślnego projektu: `computeResults(p, computeLayout(p))` w < 1500 ms (`performance.now()`).
- [ ] **Step 3:** `npx vitest run src/engine/calc.test.ts src/engine/results.test.ts`. Oczekiwane: FAIL.
- [ ] **Step 4:** Zaimplementuj pięć modułów.
- [ ] **Step 5:** `npx vitest run`. Oczekiwane: PASS.
- [ ] **Step 6:** Commit `feat(engine): metoda z powierzchni, klej i fuga, zakup, kosztorys, wyniki`.

---

### Task 9: Stan projektu, zapis i eksport/import

**Files:**
- Create: `src/state/reducer.ts`, `src/state/storage.ts`, `src/state/schema.ts`
- Modify: `src/engine/types.ts`, `src/engine/defaults.ts` (domyślna wysokość płytek, spec 5.1–5.2) oraz literały `WallSettings` w istniejących testach, jeśli `tsc` ich wymaga
- Test: `src/state/state.test.ts`

**Interfaces:**
- Consumes: `defaults.ts`, `newOpening`, `neighbours`, `wallIds`.
- Zmiana modelu (silnik dalej czyta tylko `WallSettings.tileHeight`, zawsze rozwiązaną wartość):
  - `Project.defaultTileHeight: number` — w `defaultProject()` 232;
  - `WallSettings.customHeight: boolean` — `true`, gdy ściana ma własną wysokość; `defaultWalls` daje `false`.
- Produces:

```ts
type Action =
  | { type: "setShapeKind"; kind: ShapeKind } | { type: "setDim"; key: string; value: number }
  | { type: "setRoomHeight"; value: number } | { type: "rotate" }
  | { type: "setDefaultTileHeight"; value: number } | { type: "resetWallHeight"; wallId: WallId }
  | { type: "setWall"; wallId: WallId; patch: Partial<Omit<WallSettings, "openings" | "customHeight">> }
  | { type: "addOpening"; wallId: WallId; openingType: Opening["type"] }
  | { type: "updateOpening"; wallId: WallId; openingId: string; patch: Partial<Opening> }
  | { type: "removeOpening"; wallId: WallId; openingId: string }
  | { type: "setTiles"; surface: Surface; patch: Partial<Omit<TileSettings, "chem" | "look">> }
  | { type: "setChem"; surface: Surface; patch: Partial<Chem> }
  | { type: "setLook"; surface: Surface; patch: Partial<Look> }
  | { type: "setWallColor"; color: string } | { type: "replace"; project: Project } | { type: "reset" };
reducer(p: Project, a: Action): Project
saveProject(p: Project, storage?: Storage): { ok: true } | { ok: false; reason: "quota" | "unknown" }
loadProject(storage?: Storage): Project | null       // klucz "planner-plytek/project"
exportJson(p: Project): string                       // {"app":"planner-plytek","version":1,"project":…}, 2 spacje
importJson(text: string): { ok: true; project: Project } | { ok: false; message: string }
```
- Reguły:
  - `setShapeKind` ustawia `dims = DEFAULT_DIMS[kind]`, `rotation 0` i `walls = defaultWalls(kind, defaultTileHeight)`. Ustawienia płytek i `defaultTileHeight` zostają.
  - `setDefaultTileHeight` ustawia `defaultTileHeight` i `tileHeight` każdej ściany z `customHeight: false`. Ściany z `customHeight: true` zostają bez zmian.
  - `setWall` z `tileHeight` ustawia `customHeight = tileHeight !== defaultTileHeight` (wpisanie wartości równej domyślnej znów wiąże ścianę z domyślną).
  - `resetWallHeight` ustawia na ścianie `customHeight: false` i `tileHeight = defaultTileHeight`.
  - `rotate` zmienia tylko `shape.rotation` (+90 mod 360).
  - `setTiles` ze zmianą `pattern` ustawia `wastePct = WASTE_BY_PATTERN[pattern]`.
  - `updateOpening` z `type: "door"` wymusza `sill = 0`.
  - `setRoomHeight` niczego nie przycina; zbyt wysokie płytki zgłasza `validate`.
  - `importJson`:
    - zły JSON, brak `app` albo niezgodne litery ścian dają `"To nie jest plik projektu Plannera płytek."`;
    - `version > 1` daje `"Plik pochodzi z nowszej wersji aplikacji (wersja N)."`.
  - `loadProject` przy uszkodzonych danych zwraca `null`.
  - `saveProject` zwraca `reason: "quota"`, gdy `setItem` rzuci `DOMException` o nazwie `QuotaExceededError`.

- [ ] **Step 1: Napisz testy**
  - `rotate` czterokrotnie: `walls` i otwory są identyczne jak na starcie (`toEqual`), `rotation` 0.
  - `setShapeKind("T")`: 8 ścian, każda bez otworów, `tileHeight === 232`, `customHeight === false`. `wallTiles` bez zmian.
  - Domyślna i nadpisanie: `setWall("A",{tileHeight:200})` daje A `200/customHeight true`. Potem `setDefaultTileHeight(240)`: A dalej 200, B 240. `resetWallHeight("A")`: A 240, `customHeight false`. `setWall("B",{tileHeight:240})` zostawia B `customHeight false`.
  - `setTiles({pattern:"herringbone"})` daje `wastePct 20`.
  - `addOpening("A","door")` daje `sill 0, tiledReveal false, fromWall "F"`. `addOpening("A","window")` daje `tiledReveal true`.
  - **Review Focus 1:** `setRoomHeight(2)`, a potem `setRoomHeight(269)`: wszystkie `tileHeight` dalej 232.
  - Eksport i import zwracają `toEqual(defaultProject())`. `importJson('{"app":"x"}')` daje komunikat o pliku. `version: 2` daje komunikat o wersji.
  - **Review Focus 3:** fałszywy `Storage` z `setItem`, które rzuca `new DOMException("full", "QuotaExceededError")`, daje `{ok:false, reason:"quota"}` i brak wyjątku.
  - `loadProject` przy `"{zepsute"` zwraca `null`.
- [ ] **Step 2:** `npx vitest run src/state/state.test.ts`. Oczekiwane: FAIL.
- [ ] **Step 3:** Zaimplementuj trzy moduły.
- [ ] **Step 4:** `npx vitest run`. Oczekiwane: PASS.
- [ ] **Step 5:** Commit `feat(state): reducer projektu, zapis lokalny, eksport i import JSON`.

---

### Task 10: Powłoka aplikacji, kroki 1–2

**Files:**
- Create: `src/state/useProject.ts`, `src/styles.css`, `src/ui/Header.tsx`, `src/ui/NumberField.tsx`, `src/ui/RoomStep.tsx`, `src/ui/ShapeSchema.tsx`, `src/ui/WallsStep.tsx`, `src/ui/WallPicker.tsx`, `src/ui/OpeningCard.tsx`, `src/ui/icons.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `reducer`, `saveProject`, `loadProject`, `exportJson`, `importJson`, `validate`, `heightHint`, `wallSegments`, `neighbours`, `openingX`, `inputDims`, `parseNumber`.
- Produces:
  - `useProject(): { project, dispatch, layout, results, issues, saveError: string | null }`:
    - `layout` i `results` liczone w `useMemo` od `project`;
    - autozapis w `useEffect` przy każdej zmianie;
    - przy `quota` ustawia `saveError` na `"Projekt nie mieści się w pamięci przeglądarki. Wyeksportuj go do pliku JSON albo wgraj mniejsze zdjęcie płytki."`.
  - `<NumberField value: number | null; onChange(v: number | null): void; unit: string; min?: number; allowEmpty?: boolean; invalid?: boolean />`:
    - trzyma lokalny tekst;
    - wysyła `onChange` tylko dla poprawnej liczby (≥ `min`, `round1`) albo dla `null` przy `allowEmpty`;
    - niepoprawny tekst dostaje klasę `invalid`;
    - tekst synchronizuje się z `value`, gdy pole nie ma fokusu.
- Wygląd:
  - `styles.css` przenosi blok `<style>` z makiety (linie 9–276) bez zmian wyglądu.
  - Struktura DOM i klasy kroków 1–2, nagłówka i planiku jak w makiecie.
  - Lewy panel: nagłówek przypięty do góry (`position: sticky`), z przyciskami „Importuj”, „Eksportuj” oraz „Nowy projekt”.
  - „Nowy projekt” pyta `confirm("Zacząć nowy projekt? Obecny zostanie zastąpiony domyślnym.")`.
  - Eksport pobiera plik `planner-plytek.json`.
  - Błąd importu pokazujemy pod nagłówkiem, a obecny projekt zostaje nietknięty.
- Krok 1: kształt (□ / L / T), schemat z literami (wpisywane pogrubione kobaltem, wyliczane szare), ikona ⟳ obrotu i pola wymiarów z `inputDims` plus „Wysokość pomieszczenia”.
  - Pod nim pole „Płytki do wysokości (domyślnie)” (`setDefaultTileHeight`) z tą samą podpowiedzią `heightHint` co przy ścianie; przyciski podpowiedzi ustawiają domyślną. Gdy wartość > wysokość pomieszczenia, pole ma klasę `invalid` i komunikat `"Wysokość płytek nie może przekraczać wysokości pomieszczenia."`.
- Krok 2:
  - Klikalny planik (`WallPicker`, edge-hit jak w makiecie). Nad formularzem `Ściana E · 148 cm`.
  - Pole „Kładziemy płytki” i pole „Płytki do wysokości”, pod nim podpowiedź z `heightHint`:
    - `"Górny rząd to pas 52 cm. Bez docinania w pionie:"` z przyciskami `[179,8 cm] [239,8 cm]`;
    - albo `"Same całe rzędy (4) — bez docinania w pionie."`.
  - Przy polu „Płytki do wysokości”: gdy `customHeight: false`, szary dopisek `domyślna`; gdy `true`, przycisk-link `Przywróć domyślną (232 cm)` (liczba z `defaultTileHeight`, format pl-PL) wysyłający `resetWallHeight`.
  - `OpeningCard`, zgodnie ze spec 5.3:
    - nagłówek z typem i ikoną kosza (`aria-label="Usuń otwór"`);
    - pola Szer., Wys., `Od ściany [F▾]` z odległością, Osadzenie (dla drzwi niewidoczne), `Ościeże` (`title="Głębokość ościeża"`);
    - checkbox „Płytki na ościeżu”, wyłączony przy głębokości 0;
    - dla okna podpowiedź `"Górna krawędź okna: 232 cm."`;
    - issues otworu wyświetlone w karcie.
  - Pod listą przyciski „Dodaj drzwi” i „Dodaj okno” z kolorowymi ikonami z makiety.
- Prawa kolumna na razie pokazuje placeholder sceny i surowy JSON `results`; zastąpią je Task 11–13.

- [ ] **Step 1:** Zaimplementuj pliki.
- [ ] **Step 2:** `npm run build`. Oczekiwane: bez błędów TypeScript.
- [ ] **Step 3: Sprawdź w przeglądarce** (`preview_start` z konfiguracją `app`) i porównaj z makietą:
  - domyślny projekt to L z literami A–F;
  - ⟳ obraca plan, a wybrana ściana i jej okno zostają;
  - wpisanie `59,8` i chwilowe wyczyszczenie pola nie wywraca widoku;
  - przycisk podpowiedzi ustawia 239,8;
  - otwór poza ścianą pokazuje ostrzeżenie;
  - po przeładowaniu stan zostaje;
  - eksport, „Nowy projekt” i import przywracają projekt;
  - konsola bez błędów.
- [ ] **Step 4:** Commit `feat(ui): powłoka aplikacji, pomieszczenie i ściany`.

---

### Task 11: Krok 3, karty wyników, Lista i Kosztorys

**Files:**
- Create: `src/ui/TilesStep.tsx`, `src/ui/LookFields.tsx`, `src/ui/ResultCards.tsx`, `src/ui/ListView.tsx`, `src/ui/CostView.tsx`, `src/ui/Stage.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useProject`, `listRows`, `costTable`, `plN`, `m2`, `zl`, `WASTE_BY_PATTERN`.
- Produces: `<Stage view: "iso" | "wall" | "floor" | "list" | "cost" onView />`. To pasek zakładek „3D · Ściana · Podłoga · Lista · Kosztorys” z obszarem widoku. „3D”, „Ściana” i „Podłoga” wypełnią Task 12–13; do tego czasu są placeholderem.
- Krok 3:
  - Przełącznik „Ściany / Podłoga” steruje wszystkimi polami poniżej, w tym blokiem „Wygląd”.
  - Pola płytki:
    - wymiar `a × b` z podpowiedzią `"Podaj wymiar z opakowania lub karty technicznej"`;
    - fuga mm, układ, start, obrót;
    - zapas z podpowiedzią z zakresem (spec 7.3), np. `"Poradniki: 5–10 %. W małych pomieszczeniach bierz górną granicę."` (dla karo 15–20 %, dla jodełki 15–25 %);
    - stłuczki %;
    - cena zł/m² z podpowiedzią `"Koszt liczymy od pełnych paczek, bo tak kupisz płytki w sklepie. Wyliczenie cen jest w widoku Kosztorys."`;
    - szt. w paczce z dopiskiem `"1,43 m² w paczce"`.
  - Opcja „Jodełka” jest `disabled` przy `a === b`, z `title="Jodełka wymaga płytki prostokątnej"`.
  - „Licz klej i fugę” pokazuje pola grubość, klej kg/m², worek kg, cena worka, opakowanie fugi kg, cena opakowania (siatka 2 kolumny jak w makiecie). Pod nimi podpowiedź z `glueHint()` makiety, dosłownie.
  - `LookFields` (spec 6, punkt „wygląd”):
    - ściany: Płytka, Fuga, Ściana bez płytek;
    - podłoga: Płytka, Fuga;
    - przycisk „Wgraj zdjęcie płytki ściennej/podłogowej”; działanie podepnie Task 14.
- `ResultCards` (spec 7.4):
  - m² netto, sztuki z ułożenia (całe / docinane), wynik główny z zapasem na stłuczki (wyróżniony), m² do zakupu;
  - sztuki z metody z powierzchni, różnica w szt. i %;
  - paczki z `plN`;
  - klej `"5 worków (109,4 kg)"` i fuga `"1 opakowanie (1,6 kg)"`;
  - ostrzeżenia i issues.
  - Bez cen. Gdy `ok === false`, karta pokazuje issues zamiast liczb.
- `ListView` renderuje `listRows` (klasy `sub`, `off`, `sum` jak w makiecie).
- `CostView` renderuje `costTable`: kolumny Pozycja, Ilość, Cena, Wartość, wiersz grupy, sumy „Ściany razem”, „Podłoga razem” i „Razem”, a dla pozycji bez ceny „—”.

- [ ] **Step 1:** Zaimplementuj komponenty.
- [ ] **Step 2:** `npm run build`. Oczekiwane: bez błędów.
- [ ] **Step 3: Sprawdź w przeglądarce:**
  - Lista: „Ściany razem 19,89”, „Podłoga 4,66”, „Razem 24,55”.
  - Karty: ściany 19,89 m² netto, podłoga 4,66 m².
  - Zmiana fugi albo płytki odświeża karty.
  - Kosztorys: cena podłogi 0 daje „—” i mniejszą sumę.
  - Wyłączenie „Licz klej i fugę” chowa pola i wiersze.
  - Przełącznik Ściany/Podłoga zmienia też kolory w „Wygląd”.
  - Kwadratowa płytka wyłącza „Jodełka”.
  - Konsola bez błędów.
- [ ] **Step 4:** Commit `feat(ui): płytki, karty wyników, lista powierzchni i kosztorys`.

---

### Task 12: Rzuty ścian i podłogi (SVG, spec 8.1)

**Files:**
- Create: `src/viz/WallElevation.tsx`, `src/viz/FloorPlan.tsx`
- Modify: `src/ui/Stage.tsx`

**Interfaces:**
- Consumes: `Layout` (`walls[id].pieces/narrow/region`, `floor`), `WallSurface`, `wallSegments`, kolory z `Look` i `wallColor`.
- Produces:
  - `<WallElevation wall: WallSurface; layout: SurfaceLayout | undefined; roomHeight; look: Look; wallColor />`.
  - `<FloorPlan shape; layout: SurfaceLayout | null; look: Look />`.
- Rzut ściany:
  - widok z wnętrza, y w górę (odwrócona oś SVG);
  - tło ściany w `wallColor` na pełną wysokość, pod płytkami fuga w `groutColor`;
  - kawałki z `pieces`: całe w `tileColor`, docinane w odcieniu `CUT` `#DCE2F2`, wąskie z czerwonym obrysem `#D0342C`;
  - otwory obrysowane, linia wysokości płytek, wymiary (długość, wysokość płytek, położenie otworów).
- Rzut podłogi: obrys, kawałki i litery ścian przy krawędziach (jak `drawFloor()` w makiecie).
- Oba rzuty rysują dokładnie wielokąty z `computeLayout`. Niczego nie przeliczają.

- [ ] **Step 1:** Zaimplementuj oba komponenty i podłącz je do zakładek „Ściana” i „Podłoga”.
- [ ] **Step 2:** `npm run build`. Oczekiwane: bez błędów.
- [ ] **Step 3: Sprawdź w przeglądarce:**
  - ściana A ma okno 83 × 71 z górą na 232; liczba kawałków na rysunku = `whole + cut` z karty dla samej ściany (sprawdź przez `preview_eval`, licząc elementy `[data-piece]`);
  - start „od narożnika” na ścianie C (30 cm) daje czerwony obrys wąskiego paska, jeśli powstaje;
  - podłoga L z literami A–F;
  - układ karo i jodełka rysują się poprawnie;
  - konsola bez błędów.
- [ ] **Step 4:** Commit `feat(viz): rzuty ścian i podłogi z układem płytek`.

---

### Task 13: Widok 3D (Three.js, spec 8.2)

**Files:**
- Create: `src/viz/scene/front.ts`, `src/viz/scene/build.ts`, `src/viz/Scene3D.tsx`
- Test: `src/viz/scene/front.test.ts`
- Modify: `src/ui/Stage.tsx`

**Interfaces:**
- Consumes: `wallSegments`, `outline`, `bboxOf`, `Layout`, `surfaceReport`, `openingX`.
- Produces: `isFrontWall(seg: Segment, azimuth: number, center: Pt): boolean`:
  - `camDir = [sin az, cos az]` (w planie, y w dół);
  - ściana jest z przodu, gdy `dot(seg.out, camDir) ≥ −0.02` **albo** `dot(mid − center, camDir) > 1` (reguła z `drawIso()` w makiecie i spec 8.2).
- Produces: `buildRoom(p: Project, layout: Layout, selected: WallId | null, azimuth: number): THREE.Group`:
  - podłoga i ściany tylne z płytkami: kawałki z `layout` jako jedna scalona `BufferGeometry` na powierzchnię (`mergeGeometries`), przed płaszczyzną fugi;
  - ściany przednie jako przerywane kontury na pełną wysokość z linią wysokości płytek i obrysem otworów, bez wypełnienia;
  - otwory z ościeżami: boki, nadproże, parapet okna, szyba albo skrzydło w głębi;
  - na ościeżach z płytkami siatka przedłużająca siatkę ściany, płytki tylko do `tileHeight` (zasady z `drawReveal()` w makiecie);
  - wybrana ściana z kobaltowym obrysem `#1E3A9E`.
- `Scene3D`:
  - kamera ortograficzna albo perspektywiczna (decyzja implementującego), elewacja stała 35°;
  - przeciąganie myszą w poziomie zmienia `azimuth` (start 0,65 rad), kółko przybliża;
  - podczas przeciągania `user-select: none` na `document.body`;
  - przebudowa grupy przy zmianie `project`, `azimuth` lub `selected`;
  - `dispose()` geometrii i materiałów przy odmontowaniu.

- [ ] **Step 1: Napisz test** `front.test.ts`

```ts
const front = (s, az) => { const segs = wallSegments(s), b = bboxOf(outline(s));
  return segs.filter(w => isFrontWall(w, az, [b.w / 2, b.h / 2])).map(w => w.id); };
expect(front({ kind: "rect", dims: { A: 320, B: 260 }, rotation: 0, roomHeight: 269 }, 0.65)).toEqual(["B", "C"]);
expect(front(defaultProject().shape, 0.65)).toEqual(["B", "C", "D", "E"]);
```

- [ ] **Step 2:** `npx vitest run src/viz/scene/front.test.ts`. Oczekiwane: FAIL.
- [ ] **Step 3:** Zaimplementuj `front.ts`, `build.ts` i `Scene3D.tsx`, a potem podłącz zakładkę „3D”.
- [ ] **Step 4:** `npx vitest run && npm run build`. Oczekiwane: PASS i build bez błędów.
- [ ] **Step 5: Sprawdź w przeglądarce:**
  - obrót przeciąganiem nie zaznacza liter;
  - ściany B–E są konturami przy starcie;
  - przez okno na A widać ościeże z płytkami, a spoiny zgadzają się ze ścianą;
  - drzwi na E bez płytek na ościeżu;
  - zmiana koloru płytki albo fugi widoczna w 3D;
  - mozaika 2 × 2 nie blokuje widoku (obrót płynny);
  - konsola bez błędów.
- [ ] **Step 6:** Commit `feat(viz): widok 3D pomieszczenia`.

---

### Task 14: Zdjęcie płytki (spec 8.3)

**Files:**
- Create: `src/viz/photo.ts`, `src/ui/PhotoCrop.tsx`
- Test: `src/viz/photo.test.ts`
- Modify: `src/ui/LookFields.tsx`, `src/viz/WallElevation.tsx`, `src/viz/FloorPlan.tsx`, `src/viz/scene/build.ts`

**Interfaces:**
- Consumes: akcja `setLook`, `Look.photo`.
- Produces:
  - `fitWithin(w: number, h: number, max = 1024): { w: number; h: number }`;
  - `averageColor(rgba: Uint8ClampedArray): string` w formacie `#rrggbb`;
  - `tileFlip(index: number): 0 | 180`, deterministyczny hash indeksu płytki, żeby obrót nie zmieniał się przy każdym renderze.
- `PhotoCrop`, okno modalne:
  - wczytany plik;
  - użytkownik zaznacza prostokąt jednej płytki (przeciąganie);
  - wycinek na `canvas` przeskalowany przez `fitWithin`;
  - zapis `toDataURL("image/jpeg", 0.85)` do `look.photo`;
  - propozycja `tileColor = averageColor(środkowe 50 % wycinka)`;
  - przycisk „Usuń zdjęcie” czyści `photo`.
- Tekstura:
  - w SVG jako `<pattern>` z obrazem na kawałek;
  - w 3D przez UV na płytkę, obracane z płytką (karo, jodełka) i o `tileFlip`;
  - bez zdjęcia zostaje kolor; fuga zawsze w swoim kolorze.

- [ ] **Step 1: Napisz testy**
  - `fitWithin(4000, 3000)` daje `{w:1024, h:768}`; `fitWithin(500, 400)` zostawia wymiary bez zmian.
  - `averageColor(new Uint8ClampedArray([255,0,0,255, 0,0,255,255]))` daje `"#800080"`.
  - `tileFlip(7) === tileFlip(7)`, a zbiór `tileFlip(0..99)` zawiera i 0, i 180.
- [ ] **Step 2:** `npx vitest run src/viz/photo.test.ts`. Oczekiwane: FAIL.
- [ ] **Step 3:** Zaimplementuj `photo.ts`, `PhotoCrop.tsx` i podłącz teksturę.
- [ ] **Step 4:** `npx vitest run && npm run build`. Oczekiwane: PASS.
- [ ] **Step 5: Sprawdź w przeglądarce:**
  - zdjęcie > 5 MB wgrywa się i jest zmniejszane;
  - tekstura widoczna na rzucie i w 3D, a w karo obrócona z płytką;
  - **Review Focus 3:** przy przepełnionym `localStorage` (wypełnij go przez `preview_eval`) pojawia się komunikat, a aplikacja działa dalej;
  - eksport zawiera `photo` jako data URL.
- [ ] **Step 6:** Commit `feat(viz): zdjęcie płytki jako tekstura`.

---

### Task 15: Weryfikacja końcowa

**Files:**
- Modify: `README.md` (utwórz): uruchomienie (`npm install`, `npm run dev`, `npm test`, `npm run build`), otwieranie `dist/index.html` dwuklikiem.

- [ ] **Step 1:** `npx vitest run`. Oczekiwane: wszystkie testy PASS.
- [ ] **Step 2:** `npm run build`. Oczekiwane:
  - `ls dist` pokazuje tylko `index.html`;
  - `grep -c '<script type="module"' dist/index.html` → 1, skrypt inline;
  - brak `src="/`.
- [ ] **Step 3:** Otwórz `dist/index.html` przez `file://` w przeglądarce (`open dist/index.html`). Oczekiwane: aplikacja działa bez serwera, widok 3D się renderuje, konsola bez błędów.
- [ ] **Step 4: Przejdź scenariusz ze spec 12 w UI:**
  - domyślny projekt pokazuje 19,89 / 4,66 m²;
  - klej na ścianach „5 worków (109,4 kg)”, fuga „1 opakowanie (1,6 kg)”;
  - w Kosztorysie klej 350 zł i fuga 35 zł.
- [ ] **Step 5:** Commit `docs: README z uruchomieniem`.

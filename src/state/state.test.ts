import { describe, expect, it } from "vitest";
import { DEFAULT_PRICES } from "../config/currencies";
import { defaultProject, defaultRules, offRules, WASTE_BY_PATTERN } from "../engine/defaults";
import { newOpening } from "../engine/openings";
import { reducer } from "./reducer";
import { parseProject } from "./schema";
import { exportJson, importJson, loadProject, saveProject } from "./storage";

const start = () => defaultProject();

describe("reducer", () => {
  it("rotate four times restores walls and openings", () => {
    let p = start();
    for (let i = 0; i < 4; i++) p = reducer(p, { type: "rotate" });
    expect(p.walls).toEqual(start().walls);
    expect(p.shape.rotation).toBe(0);
    expect(reducer(start(), { type: "rotate" }).shape.rotation).toBe(90);
    expect(reducer(reducer(start(), { type: "rotate" }), { type: "rotate" }).walls).toEqual(start().walls);
  });

  it("setShapeKind T gives 8 clean walls and keeps tile settings", () => {
    const p0 = reducer(start(), { type: "setTiles", surface: "wall", patch: { a: 30 } });
    const p = reducer(p0, { type: "setShapeKind", kind: "T" });
    expect(Object.keys(p.walls)).toHaveLength(8);
    for (const w of Object.values(p.walls)) {
      expect(w.openings).toEqual([]);
      expect(w.tileHeight).toBe(232);
      expect(w.customHeight).toBe(false);
    }
    expect(p.shape.rotation).toBe(0);
    expect(p.wallTiles).toEqual(p0.wallTiles);
    expect(p.floorTiles).toEqual(p0.floorTiles);
  });

  it("default tile height and per-wall override", () => {
    let p = reducer(start(), { type: "setWall", wallId: "A", patch: { tileHeight: 200 } });
    expect(p.walls.A).toMatchObject({ tileHeight: 200, customHeight: true });
    p = reducer(p, { type: "setDefaultTileHeight", value: 240 });
    expect(p.defaultTileHeight).toBe(240);
    expect(p.walls.A.tileHeight).toBe(200);
    expect(p.walls.B.tileHeight).toBe(240);
    p = reducer(p, { type: "resetWallHeight", wallId: "A" });
    expect(p.walls.A).toMatchObject({ tileHeight: 240, customHeight: false });
    p = reducer(p, { type: "setWall", wallId: "B", patch: { tileHeight: 240 } });
    expect(p.walls.B.customHeight).toBe(false);
  });

  it("changing pattern resets waste", () => {
    const p = reducer(start(), { type: "setTiles", surface: "floor", patch: { pattern: "herringbone" } });
    expect(p.floorTiles.wastePct).toBe(WASTE_BY_PATTERN.herringbone);
    expect(p.floorTiles.wastePct).toBe(20);
  });

  it("addOpening uses door/window defaults", () => {
    let p = reducer(start(), { type: "addOpening", wallId: "A", openingType: "door" });
    const door = p.walls.A.openings.at(-1)!;
    expect(door).toMatchObject({ type: "door", sill: 0, tiledReveal: false, fromWall: "F" });
    p = reducer(p, { type: "addOpening", wallId: "A", openingType: "window" });
    expect(p.walls.A.openings.at(-1)).toMatchObject({ type: "window", tiledReveal: true });
  });

  it("addOpening zone is tiled; updateOpening changes zone sill", () => {
    let p = reducer(start(), { type: "addOpening", wallId: "A", openingType: "zone" });
    const z = p.walls.A.openings.at(-1)!;
    expect(z).toMatchObject({ type: "zone", tiled: true });
    p = reducer(p, { type: "updateOpening", wallId: "A", openingId: z.id, patch: { sill: 40 } });
    expect(p.walls.A.openings.at(-1)!.sill).toBe(40);
  });

  it("updateOpening forces sill 0 for doors; removeOpening removes", () => {
    let p = reducer(start(), { type: "updateOpening", wallId: "E", openingId: "door-1", patch: { sill: 50 } });
    expect(p.walls.E.openings[0].sill).toBe(0);
    p = reducer(p, { type: "updateOpening", wallId: "A", openingId: "window-1", patch: { sill: 100 } });
    expect(p.walls.A.openings[0].sill).toBe(100);
    p = reducer(p, { type: "removeOpening", wallId: "A", openingId: "window-1" });
    expect(p.walls.A.openings).toEqual([]);
  });

  it("transient room height does not clip tile heights", () => {
    let p = reducer(start(), { type: "setRoomHeight", value: 2 });
    p = reducer(p, { type: "setRoomHeight", value: 269 });
    expect(p.shape.roomHeight).toBe(269);
    expect(Object.values(p.walls).every(w => w.tileHeight === 232)).toBe(true);
  });

  it("setDim, setChem, setLook, setWallColor, replace, reset", () => {
    let p = reducer(start(), { type: "setDim", key: "A", value: 200 });
    expect(p.shape.dims.A).toBe(200);
    p = reducer(p, { type: "setChem", surface: "wall", patch: { bagKg: 20 } });
    expect(p.wallTiles.chem.bagKg).toBe(20);
    p = reducer(p, { type: "setLook", surface: "floor", patch: { tileColor: "#000000" } });
    expect(p.floorTiles.look.tileColor).toBe("#000000");
    p = reducer(p, { type: "setWallColor", color: "#111111" });
    expect(p.wallColor).toBe("#111111");
    expect(reducer(p, { type: "reset" })).toEqual(start());
    expect(reducer(start(), { type: "replace", project: p })).toBe(p);
  });
});

describe("storage", () => {
  it("export then import round-trips", () => {
    const r = importJson(exportJson(start()));
    expect(r).toEqual({ ok: true, project: start() });
    expect(JSON.parse(exportJson(start())).app).toBe("planner-plytek");
  });

  it("accepts zones with boolean tiled, rejects zones without it", () => {
    const withZone = (tiled?: unknown) => {
      const f = JSON.parse(exportJson(start()));
      const z = { ...newOpening("zone", "F") } as Record<string, unknown>;
      if (tiled === undefined) delete z.tiled; else z.tiled = tiled;
      f.project.walls.A.openings.push(z);
      return JSON.stringify(f);
    };
    expect(importJson(withZone(false)).ok).toBe(true);
    expect(importJson(withZone()).ok).toBe(false);
    expect(importJson(withZone("yes")).ok).toBe(false);
    expect(importJson(exportJson(start())).ok).toBe(true);
  });

  it("rejects foreign, broken and newer files", () => {
    const msg = "To nie jest plik projektu Plannera płytek.";
    expect(importJson('{"app":"x"}')).toEqual({ ok: false, message: msg });
    expect(importJson("{zepsute")).toEqual({ ok: false, message: msg });
    const bad = JSON.parse(exportJson(start()));
    bad.project.walls = { A: bad.project.walls.A };
    expect(importJson(JSON.stringify(bad))).toEqual({ ok: false, message: msg });
    expect(importJson(JSON.stringify({ app: "planner-plytek", version: 2, project: {} })))
      .toEqual({ ok: false, message: "Plik pochodzi z nowszej wersji aplikacji (wersja 2)." });
  });

  it("rejects numbers that would produce Infinity downstream", () => {
    const bad = JSON.parse(exportJson(start()));
    bad.project.wallTiles.chem.bagKg = 0;
    expect(importJson(JSON.stringify(bad)).ok).toBe(false);
  });

  it("saveProject reports quota errors without throwing", () => {
    const full = { setItem() { throw new DOMException("full", "QuotaExceededError"); } } as unknown as Storage;
    expect(saveProject(start(), full)).toEqual({ ok: false, reason: "quota" });
    const odd = { setItem() { throw new Error("x"); } } as unknown as Storage;
    expect(saveProject(start(), odd)).toEqual({ ok: false, reason: "unknown" });
  });

  function memory(): Storage {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage;
  }

  it("save then load round-trips; broken data gives null", () => {
    const s = memory();
    expect(saveProject(start(), s)).toEqual({ ok: true });
    expect(loadProject(s)).toEqual(start());
    s.setItem("planner-plytek/project", "{zepsute");
    expect(loadProject(s)).toBeNull();
    expect(loadProject(memory())).toBeNull();
  });

  it("default storage that throws on access: load gives null, save gives unknown", () => {
    const saved = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { configurable: true,
      get() { throw new DOMException("blocked", "SecurityError"); } });
    try {
      expect(loadProject()).toBeNull();
      expect(saveProject(start())).toEqual({ ok: false, reason: "unknown" });
    } finally {
      if (saved) Object.defineProperty(globalThis, "localStorage", saved);
      else delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });
});

describe("schema dims", () => {
  const bad = (mut: (p: ReturnType<typeof start>) => void) => {
    const doc = JSON.parse(exportJson(start()));
    mut(doc.project);
    return importJson(JSON.stringify(doc)).ok;
  };
  it("requires every dim of the shape kind, positive", () => {
    expect(bad(p => { p.shape.dims = {}; })).toBe(false);
    expect(bad(p => { p.shape.dims = { A: 320, B: 260 }; })).toBe(false); // rect keys on an L
    expect(bad(p => { delete p.shape.dims.D; })).toBe(false);
    expect(bad(p => { p.shape.dims.D = 0; })).toBe(false);
    expect(bad(p => { p.shape.dims.Z = 5; })).toBe(true); // extra keys tolerated
  });
});

describe("schema cutMargin", () => {
  const load = (mut: (p: any) => void) => {
    const doc = JSON.parse(exportJson(start()));
    mut(doc.project);
    return parseProject(doc.project);
  };
  it("brak cutMargin → 1 na obu powierzchniach", () => {
    const p = load(p => { delete p.wallTiles.cutMargin; delete p.floorTiles.cutMargin; });
    expect(p?.wallTiles.cutMargin).toBe(1);
    expect(p?.floorTiles.cutMargin).toBe(1);
  });
  it("odrzuca ujemny, zachowuje podany", () => {
    expect(load(p => { p.wallTiles.cutMargin = -1; })).toBeNull();
    expect(load(p => { p.floorTiles.cutMargin = 2.5; })?.floorTiles.cutMargin).toBe(2.5);
  });
  it("domyślnie 1", () => {
    const p = defaultProject();
    expect(p.wallTiles.cutMargin).toBe(1);
    expect(p.floorTiles.cutMargin).toBe(1);
  });
});

describe("schema startV", () => {
  const load = (mut: (p: any) => void) => {
    const doc = JSON.parse(exportJson(start()));
    mut(doc.project);
    return parseProject(doc.project);
  };
  it("brak pola → wczytane, bez wartości", () => {
    const p = load(p => { delete p.wallTiles.startV; });
    expect(p).not.toBeNull();
    expect(p?.wallTiles.startV).toBeUndefined();
  });
  it("zachowuje top i floor", () => {
    expect(load(p => { p.wallTiles.startV = "top"; })?.wallTiles.startV).toBe("top");
    expect(load(p => { p.wallTiles.startV = "floor"; })?.wallTiles.startV).toBe("floor");
  });
  it("odrzuca wartość spoza listy", () => {
    expect(load(p => { p.wallTiles.startV = "bottom"; })).toBeNull();
  });
});

describe("schema photo", () => {
  const withPhoto = (photo: unknown) => {
    const doc = JSON.parse(exportJson(start()));
    doc.project.wallTiles.look.photo = photo;
    return importJson(JSON.stringify(doc)).ok;
  };
  it("accepts null and an embedded image", () => {
    expect(withPhoto(null)).toBe(true);
    expect(withPhoto("data:image/jpeg;base64,/9j/4AAQSkZJRg==")).toBe(true);
    expect(withPhoto("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
  });
  it("rejects anything that is not an embedded image", () => {
    expect(withPhoto("https://example.com/x.jpg")).toBe(false);
    expect(withPhoto("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false);
    expect(withPhoto('data:image/png;base64,AAAA")')).toBe(false);
    expect(withPhoto(5)).toBe(false);
  });
});

describe("layout rules", () => {
  const ids = (l: { id: string }[]) => l.map(r => r.id);
  const on = (l: { id: string; on: boolean }[]) => l.filter(r => r.on).map(r => r.id);

  it("defaultProject has default rules and no entry door", () => {
    const p = start();
    expect(p.layoutRules).toEqual(defaultRules());
    expect(p.entryDoorId).toBeNull();
    expect(ids(p.layoutRules.floor)).toEqual(["doorWall", "noNarrow", "viewAxis"]);
    expect(ids(p.layoutRules.wall)).toEqual(["noNarrow", "wallsMatchFloor"]);
    expect(on(p.layoutRules.floor)).toEqual(["doorWall", "noNarrow"]);
    expect(on(p.layoutRules.wall)).toEqual(["noNarrow"]);
    expect(on(offRules().floor)).toEqual([]);
    expect(ids(offRules().wall)).toEqual(ids(defaultRules().wall));
  });

  it("moveRule swaps neighbours and is a no-op at the ends", () => {
    const p = reducer(start(), { type: "moveRule", surface: "floor", id: "noNarrow", dir: -1 });
    expect(ids(p.layoutRules.floor)).toEqual(["noNarrow", "doorWall", "viewAxis"]);
    expect(p.layoutRules.wall).toEqual(start().layoutRules.wall);
    const q = reducer(start(), { type: "moveRule", surface: "floor", id: "doorWall", dir: -1 });
    expect(q.layoutRules.floor).toEqual(start().layoutRules.floor);
    const r = reducer(start(), { type: "moveRule", surface: "floor", id: "viewAxis", dir: 1 });
    expect(r.layoutRules.floor).toEqual(start().layoutRules.floor);
  });

  it("setRule toggles only that rule", () => {
    const p = reducer(start(), { type: "setRule", surface: "floor", id: "viewAxis", on: true });
    expect(on(p.layoutRules.floor)).toEqual(["doorWall", "noNarrow", "viewAxis"]);
    expect(p.layoutRules.wall).toEqual(start().layoutRules.wall);
    const q = reducer(p, { type: "setRule", surface: "floor", id: "doorWall", on: false });
    expect(on(q.layoutRules.floor)).toEqual(["noNarrow", "viewAxis"]);
  });

  it("setEntryDoor sets and clears", () => {
    const p = reducer(start(), { type: "setEntryDoor", id: "door-1" });
    expect(p.entryDoorId).toBe("door-1");
    expect(reducer(p, { type: "setEntryDoor", id: null }).entryDoorId).toBeNull();
  });

  it("removeOpening clears the entry door only when it is the one removed", () => {
    let p = reducer(start(), { type: "setEntryDoor", id: "door-1" });
    expect(reducer(p, { type: "removeOpening", wallId: "A", openingId: "window-1" }).entryDoorId).toBe("door-1");
    expect(reducer(p, { type: "removeOpening", wallId: "E", openingId: "door-1" }).entryDoorId).toBeNull();
    p = reducer(p, { type: "setShapeKind", kind: "T" });
    expect(p.entryDoorId).toBeNull();
  });

  const parsed = (mut: (p: Record<string, unknown>) => void) => {
    const p = JSON.parse(JSON.stringify(start()));
    mut(p);
    return parseProject(p);
  };

  it("parseProject of an old save turns all rules off", () => {
    const r = parsed(p => { delete p.layoutRules; delete p.entryDoorId; });
    expect(r).toEqual({ ...start(), layoutRules: offRules(), entryDoorId: null });
  });

  it("parseProject rejects garbage layoutRules and entryDoorId", () => {
    expect(parsed(p => { p.layoutRules = "x"; })).toBeNull();
    expect(parsed(p => { p.layoutRules = { floor: [], wall: 3 }; })).toBeNull();
    expect(parsed(p => { p.layoutRules = { floor: [{ id: 1, on: true }], wall: [] }; })).toBeNull();
    expect(parsed(p => { p.layoutRules = { floor: [{ id: "doorWall", on: "y" }], wall: [] }; })).toBeNull();
    expect(parsed(p => { p.entryDoorId = 5; })).toBeNull();
    expect(parsed(p => { p.entryDoorId = "door-1"; })?.entryDoorId).toBe("door-1");
  });

  it("parseProject drops unknown, duplicate and wrong-surface ids and appends missing ones off", () => {
    const r = parsed(p => {
      p.layoutRules = {
        floor: [{ id: "viewAxis", on: true }, { id: "bogus", on: true }, { id: "viewAxis", on: false },
          { id: "wallsMatchFloor", on: true }],
        wall: [],
      };
    })!;
    expect(r.layoutRules.floor).toEqual([{ id: "viewAxis", on: true }, { id: "doorWall", on: false },
      { id: "noNarrow", on: false }]);
    expect(r.layoutRules.wall).toEqual(offRules().wall);
  });
});

describe("currency", () => {
  const parse = (patch: Record<string, unknown>) => {
    const raw = JSON.parse(JSON.stringify(start())) as Record<string, unknown>;
    delete raw.currency;
    return parseProject({ ...raw, ...patch });
  };
  it("missing currency reads as PLN with prices unchanged", () => {
    const r = parse({})!;
    expect(r.currency).toBe("PLN");
    expect(r.wallTiles.pricePerM2).toBe(120);
    expect(r.wallTiles.chem.bagPrice).toBe(70);
  });
  it("unknown currency reads as PLN", () => {
    expect(parse({ currency: "JPY" })!.currency).toBe("PLN");
  });
  it("setCurrency changes only currency", () => {
    const p = reducer(start(), { type: "setCurrency", currency: "EUR" });
    expect(p.currency).toBe("EUR");
    expect(p.wallTiles.pricePerM2).toBe(120);
    expect(p.floorTiles.pricePerM2).toBe(120);
    expect(p.wallTiles.chem.bagPrice).toBe(70);
    expect(p.wallTiles.chem.packPrice).toBe(35);
    expect({ ...p, currency: "PLN" }).toEqual(start());
  });
  it("reset keeps the currency and uses its default prices", () => {
    const p = reducer(reducer(start(), { type: "setCurrency", currency: "SEK" }), { type: "reset" });
    expect(p.currency).toBe("SEK");
    expect(p.floorTiles.pricePerM2).toBe(DEFAULT_PRICES.SEK.pricePerM2);
    expect(p.wallTiles.chem.bagPrice).toBe(DEFAULT_PRICES.SEK.bagPrice);
    expect(p.floorTiles.chem.packPrice).toBe(DEFAULT_PRICES.SEK.packPrice);
  });
  it("export then import keeps the currency", () => {
    const r = importJson(exportJson({ ...start(), currency: "CHF" }));
    expect(r.ok && r.project.currency).toBe("CHF");
  });
});

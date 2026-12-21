import { memo, useEffect, useRef } from "react";
import { Trans } from "react-i18next";
import * as THREE from "three";
import type { Layout } from "../engine/results";
import type { Project, WallId } from "../engine/types";
import { buildRoom, disposeRoom, updateRoom, type RoomData } from "./scene/build";

interface Props { project: Project; layout: Layout; selected: WallId }

const START_AZIMUTH = 0.65;
const ELEVATION = (35 * Math.PI) / 180;
const PAD = 1.12;

/** Owns the renderer, camera and drag/zoom state. The room is swapped in with `setRoom`; azimuth changes never rebuild geometry. */
function createView(host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.cssText = "width:100%;height:100%;display:block;cursor:grab;touch-action:none";
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 10);
  const st = { az: START_AZIMUTH, zoom: 1, selected: null as WallId | null, room: null as THREE.Group | null, frame: 0 };

  function fit() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!st.room || w === 0 || h === 0) return;
    const r = st.room.userData.room as RoomData;
    const sa = Math.sin(st.az), ca = Math.cos(st.az), se = Math.sin(ELEVATION), ce = Math.cos(ELEVATION);
    const dir = new THREE.Vector3(ce * sa, se, ce * ca);
    const right = new THREE.Vector3(ca, 0, -sa), up = new THREE.Vector3(-se * sa, ce, -se * ca);
    const c = new THREE.Vector3(r.center[0], r.height / 2, r.center[1]);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const x of [0, r.w]) for (const y of [0, r.height]) for (const z of [0, r.d]) {
      const q = new THREE.Vector3(x, y, z).sub(c);
      u0 = Math.min(u0, q.dot(right)); u1 = Math.max(u1, q.dot(right));
      v0 = Math.min(v0, q.dot(up)); v1 = Math.max(v1, q.dot(up));
    }
    const aspect = w / h;
    const bw = (u1 - u0) * PAD, bh = (v1 - v0) * PAD;
    let hw = Math.max(bw / 2, (bh / 2) * aspect);
    hw /= st.zoom;
    const hh = hw / aspect, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const reach = Math.hypot(r.w, r.d, r.height) * 2;
    camera.left = cu - hw; camera.right = cu + hw; camera.top = cv + hh; camera.bottom = cv - hh;
    camera.near = 1; camera.far = reach * 2;
    camera.position.copy(c).addScaledVector(dir, reach);
    camera.up.set(0, 1, 0);
    camera.lookAt(c);
    camera.updateProjectionMatrix();
  }
  function draw() {
    st.frame = 0;
    renderer.render(scene, camera);
  }
  function redraw() { if (!st.frame) st.frame = requestAnimationFrame(draw); }
  function refresh() {
    if (st.room) updateRoom(st.room, st.selected, st.az);
    fit();
    redraw();
  }
  function resize() {
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    fit();
    redraw();
  }

  let dragX: number | null = null;
  const el = renderer.domElement;
  const down = (e: PointerEvent) => {
    e.preventDefault();
    dragX = e.clientX;
    el.setPointerCapture(e.pointerId);
    document.body.style.userSelect = "none";
    el.style.cursor = "grabbing";
  };
  const move = (e: PointerEvent) => {
    if (dragX === null) return;
    st.az += (e.clientX - dragX) * 0.01;
    dragX = e.clientX;
    refresh();
  };
  const up = () => {
    dragX = null;
    document.body.style.userSelect = "";
    el.style.cursor = "grab";
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    st.zoom = Math.min(4, Math.max(0.5, st.zoom * Math.exp(-e.deltaY * 0.001)));
    fit();
    redraw();
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", wheel, { passive: false });
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  return {
    setRoom(room: THREE.Group) {
      if (st.room) { scene.remove(st.room); disposeRoom(st.room); }
      st.room = room;
      scene.add(room);
      refresh();
    },
    setSelected(id: WallId) { st.selected = id; refresh(); },
    redraw,
    get azimuth() { return st.az; },
    destroy() {
      ro.disconnect();
      cancelAnimationFrame(st.frame);
      document.body.style.userSelect = "";
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      if (st.room) { scene.remove(st.room); disposeRoom(st.room); }
      renderer.dispose();
      el.remove();
    },
  };
}

type View = ReturnType<typeof createView>;

/** 3D room: tiled back walls, outlined front walls, drag to rotate, wheel to zoom. */
export const Scene3D = memo(function Scene3D({ project, layout, selected }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<View | null>(null);

  useEffect(() => {
    const v = createView(host.current!);
    view.current = v;
    return () => { v.destroy(); view.current = null; };
  }, []);

  // Rebuilding merged tile geometry is the expensive part: only project/layout changes do it.
  // Selection and azimuth just re-apply visibility and colours (updateRoom).
  const current = useRef(selected);
  current.current = selected;
  useEffect(() => {
    const v = view.current!;
    v.setRoom(buildRoom(project, layout, current.current, v.azimuth, v.redraw));
  }, [project, layout]);

  useEffect(() => { view.current!.setSelected(selected); }, [selected]);

  return (
    <>
      <div className="caption"><Trans i18nKey="viz.scene3dCaption" components={{ b: <b /> }} /></div>
      <div ref={host} className="scene3d" />
    </>
  );
});

"use client";
/** Turnable 3D view of the assembled ring: both halves around a faint shaft, the magnets in their pockets.
 *  three.js is loaded only on this page. */
import { useEffect, useRef } from "react";
import type { RingLayout } from "@/lib/hardware/magnetRing";

export interface HalfMesh { pos: Float32Array; idx: Uint32Array }

type Three = typeof import("three");
type Scene = {
  T: Three; renderer: import("three").WebGLRenderer; scene: import("three").Scene;
  camera: import("three").PerspectiveCamera; group: import("three").Group; target: import("three").Vector3; stop: () => void;
};

/** Read a CSS colour token so the view follows the app theme. */
const token = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

export default function RingPreview({ half, layout, label }: { half: HalfMesh; layout: RingLayout; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const ctx = useRef<Scene | null>(null);
  const pending = useRef<{ half: HalfMesh; layout: RingLayout }>({ half, layout });

  // set up once
  useEffect(() => {
    let dead = false;
    let made: Scene | null = null;
    (async () => {
      const T = await import("three");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      const el = box.current;
      if (dead || !el) return;
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
      el.appendChild(renderer.domElement);
      const scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xffffff, 0x223344, 1.6));
      const sun = new T.DirectionalLight(0xffffff, 2.2);
      sun.position.set(60, -80, 120);
      scene.add(sun);
      const camera = new T.PerspectiveCamera(35, 1, 1, 2000);
      camera.up.set(0, 0, 1);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 1.2;
      controls.addEventListener("start", () => { controls.autoRotate = false; });
      const group = new T.Group();
      scene.add(group);

      const resize = () => {
        const w = el.clientWidth, h = el.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(1, h);
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();
      let raf = 0;
      const loop = () => { controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
      loop();
      made = {
        T, renderer, scene, camera, group, target: controls.target,
        stop: () => { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); },
      };
      ctx.current = made;
      fill(made, pending.current.half, pending.current.layout, true);
    })();
    return () => { dead = true; made?.stop(); ctx.current = null; };
  }, []);

  // new model
  useEffect(() => {
    pending.current = { half, layout };
    if (ctx.current) fill(ctx.current, half, layout, false);
  }, [half, layout]);

  return <div className="bd-view" ref={box} role="img" aria-label={label} />;
}

function fill(s: Scene, half: HalfMesh, l: RingLayout, first: boolean) {
  const { T, group, camera, target } = s;
  for (const c of [...group.children]) {
    group.remove(c);
    const m = c as import("three").Mesh;
    m.geometry?.dispose();
    (m.material as import("three").Material | undefined)?.dispose();
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(half.pos, 3));
  geo.setIndex(new T.BufferAttribute(half.idx, 1));
  geo.computeVertexNormals();
  const ringMat = (c: string) => new T.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.05, flatShading: true });
  const a = new T.Mesh(geo, ringMat(token("--accent", "#3fb6ff")));
  const b = new T.Mesh(geo, ringMat(token("--warm", "#4a8cff")));
  b.rotation.z = Math.PI;
  group.add(a, b);

  // magnets: discs standing upright, flat side facing out
  const D = l.params.magnetD, t = l.params.magnetT;
  const zc = l.magnetZ;
  const disc = new T.CylinderGeometry(D / 2, D / 2, t, 40);
  const outer = new T.MeshStandardMaterial({ color: "#c8ced6", roughness: 0.25, metalness: 0.8 });
  for (const base of l.angles) for (const ang of [base, base + 180]) {
    const m = new T.Mesh(disc, outer);
    const r = (ang * Math.PI) / 180;
    m.position.set(l.magnetR * Math.cos(r), l.magnetR * Math.sin(r), zc);
    m.rotation.z = r - Math.PI / 2;     // cylinder axis (y) → radial
    group.add(m);
  }
  // the shaft, faint
  const shaftLen = l.height * 4;
  const shaft = new T.Mesh(
    new T.CylinderGeometry(l.params.shaft / 2, l.params.shaft / 2, shaftLen, 64),
    new T.MeshStandardMaterial({ color: token("--muted", "#8ea2b8"), transparent: true, opacity: 0.25 }),
  );
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = l.height / 2;
  group.add(shaft);

  if (first) {
    const d = l.outer * 3.6;
    camera.position.set(d * 0.55, -d * 0.7, d * 0.55);
    target.set(0, 0, l.height / 2);
    camera.lookAt(target);
  }
}

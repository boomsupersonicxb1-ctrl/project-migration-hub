import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { aircraftModelPath, MODEL_LENGTHS, WHITE_MODEL } from '@/data/aircraftModels';
import { EARTH_RADIUS, aircraftScale } from './mapProjection';
import type { Livery } from '@/data/liveries';
import type { PlaneShape, WingletStyle } from '@/data/aircraftTypes';

/**
 * Aircraft model conventions:
 * - Nose points along local +Z (the direction of travel).
 * - Belly points along local -Y, up along +Y.
 * - A root group holds the plane; scale is applied to the root only.
 */

interface ShapeSpec {
  len: number;
  r: number;
  xt: number;
  rf: number;
  rr: number;
  tf: number;
  tr: number;
  H: number;
  er: number;
  el: number;
  ex: number[];
}

const SHAPES: Record<PlaneShape, ShapeSpec> = {
  wide: { len: 1.6, r: 0.09, xt: 1, rf: 0.25, rr: -0.25, tf: -0.45, tr: -0.62, H: 0.6, er: 0.075, el: 0.4, ex: [0.4] },
  narrow: { len: 1.15, r: 0.065, xt: 0.62, rf: 0.15, rr: -0.15, tf: -0.3, tr: -0.42, H: 0.45, er: 0.05, el: 0.28, ex: [0.26] },
  quad: { len: 1.75, r: 0.1, xt: 1.05, rf: 0.3, rr: -0.3, tf: -0.55, tr: -0.75, H: 0.65, er: 0.07, el: 0.36, ex: [0.34, 0.68] },
  regional: { len: 0.85, r: 0.055, xt: 0.5, rf: 0.12, rr: -0.1, tf: -0.18, tr: -0.3, H: 0.34, er: 0.04, el: 0.22, ex: [] },
  turboprop: { len: 0.95, r: 0.06, xt: 0.64, rf: 0.1, rr: -0.08, tf: 0.04, tr: -0.14, H: 0.36, er: 0.04, el: 0.26, ex: [0.2] },
};

interface ModelInfo {
  icao?: string;
  callsign?: string;
  shape: PlaneShape;
  winglet: WingletStyle;
  typeName: string;
  size: number;
}

function quadGeometry(pts: number[][]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

function quadPanel(pts: number[][], m: THREE.Material): THREE.Mesh {
  return new THREE.Mesh(quadGeometry(pts), m);
}

function buildProceduralPlane(livery: Livery, info: ModelInfo): THREE.Group {
  const P = SHAPES[info.shape];
  const isTp = info.shape === 'turboprop';
  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);

  const { len, r } = P;
  const zb = -len / 2;
  const wy = isTp ? r * 0.55 : -r * 0.35;
  const T = P.xt;
  const tf = P.tf;
  const tr = P.tr;

  const mat = (c: number, s = 60) =>
    new THREE.MeshPhongMaterial({ color: c, shininess: s, side: THREE.DoubleSide });
  const top = mat(livery.top, livery.code === 'AAL' ? 120 : 60);
  const belly = mat(livery.belly);
  const eng = mat(livery.engine);
  const tail = mat(livery.tail);

  // fuselage: main tube + slightly larger belly half-shell
  const cyl = (a: number, b: number, l: number, m: THREE.Material) =>
    new THREE.Mesh(new THREE.CylinderGeometry(a, b, l, 16).rotateX(Math.PI / 2), m);
  g.add(cyl(r, r, len, top));
  g.add(
    new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.012, r * 1.012, len, 16, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2),
      belly,
    ),
  );

  // nose cone at +Z (forward) and tail cone at -Z
  const nose = new THREE.Mesh(new THREE.ConeGeometry(r, 0.24, 16).rotateX(Math.PI / 2), top);
  nose.position.z = len / 2 + 0.12;
  g.add(nose);
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(r, 0.32, 16).rotateX(-Math.PI / 2), top);
  tailCone.position.z = zb - 0.16;
  g.add(tailCone);

  // cockpit windshield
  const ck = new THREE.Mesh(
    new THREE.BoxGeometry(r * 1.2, r * 0.35, 0.09),
    new THREE.MeshPhongMaterial({ color: 0x0a1424, shininess: 120 }),
  );
  ck.position.set(0, r * 0.55, len / 2 + 0.05);
  g.add(ck);

  // upper-deck hump for quads (A380 full-length, 747 partial)
  if (info.shape === 'quad') {
    const is380 = /380/.test(info.typeName);
    const hm = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), top);
    hm.scale.set(r * 0.95, r * 0.85, is380 ? len * 0.42 : 0.34);
    hm.position.set(0, r * 0.45, is380 ? len * 0.1 : len * 0.28);
    g.add(hm);
  }

  const lead = (x: number) => P.rf + (P.tf - P.rf) * ((x - 0.08) / (T - 0.08));
  const wlBig = info.shape === 'wide' || info.shape === 'quad' ? 1.3 : 1;

  for (const s of [1, -1]) {
    // main wing
    g.add(quadPanel([[0.08 * s, wy, P.rf], [T * s, wy, tf], [T * s, wy, tr], [0.08 * s, wy, P.rr]], top));

    // wingtip devices
    if (info.winglet === 'raked') {
      g.add(quadPanel([[T * s, wy, tf], [(T + 0.14) * s, wy + 0.06, tf - 0.22], [(T + 0.14) * s, wy + 0.06, tr - 0.12], [T * s, wy, tr]], top));
    } else if (info.winglet === 'winglet' || info.winglet === 'split') {
      g.add(quadPanel([[T * s, wy, tf], [(T + 0.03) * s, wy + 0.17 * wlBig, tf - 0.1], [(T + 0.03) * s, wy + 0.17 * wlBig, tr - 0.03], [T * s, wy, tr]], top));
    }
    if (info.winglet === 'split') {
      g.add(quadPanel([[T * s, wy, tf - 0.05], [(T + 0.02) * s, wy - 0.09, tf - 0.12], [(T + 0.02) * s, wy - 0.09, tr], [T * s, wy, tr]], top));
    } else if (info.winglet === 'curved') {
      g.add(quadPanel([[T * s, wy, tf], [(T + 0.05) * s, wy + 0.06, tf - 0.1], [(T + 0.05) * s, wy + 0.06, tr - 0.04], [T * s, wy, tr]], top));
      g.add(quadPanel([[(T + 0.05) * s, wy + 0.06, tf - 0.1], [(T + 0.06) * s, wy + 0.22, tf - 0.17], [(T + 0.06) * s, wy + 0.22, tr - 0.08], [(T + 0.05) * s, wy + 0.06, tr - 0.04]], top));
    }

    // horizontal stabiliser
    g.add(quadPanel([[0.05 * s, 0, zb + 0.22], [0.38 * s, 0, zb - 0.05], [0.38 * s, 0, zb - 0.15], [0.05 * s, 0, zb + 0.05]], top));

    // engines under wings
    for (const ex of P.ex) {
      const e = cyl(P.er, P.er * 0.85, P.el, eng);
      const ey = isTp ? wy - 0.02 : wy - P.er * 0.8;
      e.position.set(ex * s, ey, lead(ex) + P.el * 0.2);
      g.add(e);
      if (isTp) {
        const d = new THREE.Mesh(
          new THREE.CircleGeometry(0.15, 18),
          new THREE.MeshBasicMaterial({ color: 0xcccccc, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
        );
        d.position.set(ex * s, ey, e.position.z + P.el / 2 + 0.01);
        g.add(d);
      }
    }

    // regional jets: engines at rear fuselage
    if (info.shape === 'regional') {
      const e = cyl(0.04, 0.035, 0.24, eng);
      e.position.set(0.1 * s, r * 0.4, zb + 0.2);
      g.add(e);
    }
  }

  // vertical tail fin
  const y0 = r * 0.7;
  const F: [[number, number], [number, number], [number, number], [number, number]] = [[zb + 0.5, y0], [zb + 0.14, y0 + P.H], [zb + 0.02, y0 + P.H], [zb + 0.1, y0]];
  g.add(quadPanel(F.map((p) => [0, p[1], p[0]]), tail));

  // livery decoration on fuselage sides
  const fz = (v: number) => F[0][0] + (F[1][0] - F[0][0]) * v;
  const rz = (v: number) => F[3][0] + (F[2][0] - F[3][0]) * v;
  const pt = (u: number, v: number, o: number): [number, number, number] => [o, y0 + P.H * v, fz(v) + (rz(v) - fz(v)) * u];
  const band = (a0: number, b0: number, a1: number, b1: number, col: number) => {
    const m = mat(col, 70);
    for (const o of [0.004, -0.004]) {
      g.add(quadPanel([pt(a0, 0, o), pt(a1, 1, o), pt(b1, 1, o), pt(b0, 0, o)], m));
    }
  };
  const ac = livery.accent;
  if (livery.pattern === 'ribbon') {
    band(0.1, 0.3, 0.4, 0.62, ac);
    band(0.3, 0.4, 0.62, 0.74, 0xdfe3ea);
  } else if (livery.pattern === 'band') {
    band(0.3, 0.52, 0.42, 0.64, ac);
  } else if (livery.pattern === 'stripes') {
    band(0.05, 0.25, 0.35, 0.55, 0xc8102e);
    band(0.5, 0.7, 0.8, 1, 0x0b4f9e);
  } else if (livery.pattern === 'dot') {
    for (const o of [0.005, -0.005]) {
      const d = new THREE.Mesh(
        new THREE.CircleGeometry(P.H * 0.22, 20).rotateY(Math.PI / 2),
        mat(ac, 70),
      );
      const q = pt(0.5, 0.55, o);
      d.position.set(q[0], q[1], q[2]);
      g.add(d);
    }
  }

  root.scale.setScalar((info.shape === 'narrow' || info.shape === 'regional' || isTp ? 0.05 : 0.045) * (info.size || 1));
  return root;
}

// Cached templates retain original textures; instances own geometry/materials for safe disposal.
const loadedGlb = new Map<string, Promise<THREE.Group>>();
async function loadTemplate(path: string): Promise<THREE.Group> {
  let pending = loadedGlb.get(path);
  if (!pending) {
    pending = (async () => {
      const response = await fetch(path);
      if (!response.ok || !response.headers.get('content-type')?.includes('model') && response.headers.get('content-type')?.includes('text/html')) throw new Error('Model unavailable');
      const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '/');
      const model = gltf.scene;
      // Source GLBs include their Sketchfab axis transforms. Delta's tail is at +Z;
      // all other present models have their tail at -Z, so only Delta needs a half-turn.
      if (path === '/dal_a359.glb') model.rotation.y += Math.PI;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const length = box.max.z - box.min.z;
      const normalized = new THREE.Group();
      model.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
      normalized.add(model);
      normalized.scale.setScalar(1 / Math.max(length, 0.001));
      const template = new THREE.Group();
      template.add(normalized);
      template.userData['modelPath'] = path;
      template.userData['lengthMeters'] = MODEL_LENGTHS[path] ?? 40;
      return template;
    })();
    loadedGlb.set(path, pending);
  }
  return pending;
}
export async function buildAircraftModel(livery: Livery, info: ModelInfo): Promise<THREE.Group> {
  const wanted = aircraftModelPath(info.callsign ?? livery.code, info.icao ?? '');
  try {
    const template = await loadTemplate(wanted).catch(() => loadTemplate(WHITE_MODEL));
    const instance = clone(template) as THREE.Group;
    instance.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry = object.geometry.clone();
        object.material = Array.isArray(object.material) ? object.material.map((m) => m.clone()) : object.material.clone();
        object.frustumCulled = false;
      }
    });
    // Existing zoom adaptation converges to this exact physical length at zoom 18.
    instance.scale.setScalar(Number(template.userData['lengthMeters']) / EARTH_RADIUS / aircraftScale(18));
    instance.userData['requestedModel'] = wanted;
    return instance;
  } catch {
    const fallback = buildProceduralPlane(livery, info);
    fallback.userData['modelPath'] = 'procedural fallback';
    return fallback;
  }
}

export const hexColor = (c: number): string => '#' + c.toString(16).padStart(6, '0');

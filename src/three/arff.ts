import * as THREE from 'three';
import type { TaxiPoint } from '@/lib/arff';
import { bearing, greatCircleAngle, llToVec } from '@/lib/geo';
import { aircraftScale, EARTH_RADIUS, headingBasis } from './mapProjection';

function tender(): THREE.Group {
  const truck = new THREE.Group();
  const body = new THREE.MeshPhongMaterial({ color: 0xd9f13c, shininess: 85 });
  const red = new THREE.MeshPhongMaterial({ color: 0xd92336, shininess: 70 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x113c50, shininess: 130 });
  const tire = new THREE.MeshPhongMaterial({ color: 0x101923 });
  const box = (x: number, y: number, z: number, px: number, py: number, pz: number, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), mat); mesh.position.set(px, py, pz); truck.add(mesh); return mesh;
  };
  box(3.1, 2, 8.2, 0, 2, -0.8, body);
  box(3.1, 2.5, 2.8, 0, 2.5, 3.5, body);
  box(2.8, 1, 0.04, 0, 3.1, 4.92, glass);
  box(3.14, 0.35, 10.2, 0, 1.7, 0, red);
  box(3.3, 0.5, 0.4, 0, 0.8, 5, tire);
  box(0.22, 0.3, 2.2, 0, 4.05, 1, red);
  for (const x of [-1.6, 1.6]) for (const z of [-3.6, -0.8, 3.2]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.4, 12).rotateZ(Math.PI / 2), tire);
    wheel.position.set(x, 0.7, z); truck.add(wheel);
  }
  for (const x of [-1, 1]) {
    const lamp = new THREE.MeshPhongMaterial({ color: x < 0 ? 0xff253d : 0xffb82c, emissive: x < 0 ? 0xff132b : 0xffa800, emissiveIntensity: 3 });
    const light = box(0.7, 0.25, 0.45, x, 3.9, 3.4, lamp);
    light.userData['beacon'] = true;
  }
  truck.traverse((o) => { o.frustumCulled = false; });
  return truck;
}

export class ArffConvoy {
  readonly group = new THREE.Group();
  private trucks = [tender(), tender(), tender()];
  private progress = 0;
  private lengths: number[];
  private total: number;
  paused = false;
  arrived = false;
  constructor(private route: TaxiPoint[]) {
    this.group.add(...this.trucks);
    this.lengths = route.slice(1).map((p, i) => { const a = route[i] ?? p; return greatCircleAngle(a[1], a[0], p[1], p[0]) * EARTH_RADIUS; });
    this.total = this.lengths.reduce((a, b) => a + b, 0);
  }
  update(dt: number, elapsed: number, zoom: number): void {
    if (!this.paused) this.progress += dt * 18;
    this.arrived = this.progress >= this.total + 44;
    this.trucks.forEach((truck, i) => {
      let remaining = Math.max(0, Math.min(this.total - i * 14, this.progress - i * 22));
      let segment = 0;
      while (segment < this.lengths.length - 1 && remaining > (this.lengths[segment] ?? 0)) { remaining -= this.lengths[segment] ?? 0; segment++; }
      const a = this.route[segment], b = this.route[segment + 1];
      if (!a || !b) return;
      const t = Math.min(1, remaining / Math.max(0.001, this.lengths[segment] ?? 1));
      const lon = a[0] + (b[0] - a[0]) * t, lat = a[1] + (b[1] - a[1]) * t;
      truck.position.copy(llToVec(lat, lon, 1 + 0.2 / EARTH_RADIUS));
      truck.quaternion.setFromRotationMatrix(headingBasis(lat, lon, bearing(a[1], a[0], b[1], b[0])));
      truck.scale.setScalar(Math.min(6, aircraftScale(zoom) / aircraftScale(18)) / EARTH_RADIUS);
      truck.traverse((o) => {
        if (o instanceof THREE.Mesh && o.userData['beacon']) {
          (o.material as THREE.MeshPhongMaterial).emissiveIntensity = this.paused ? 1 : 1 + 5 * Math.max(0, Math.sin(elapsed * 10 + i * 2 + o.position.x));
        }
      });
    });
  }
  dispose(): void {
    const materials = new Set<THREE.Material>();
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => materials.add(m)); } });
    materials.forEach((m) => m.dispose());
    this.group.removeFromParent();
  }
}

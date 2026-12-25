import * as THREE from 'three';
export interface LiveryStyle {
name: string;
fuselage: string;
tail: string;
accent: string;
}
export function buildAircraft(shape: string, livery: LiveryStyle): THREE.Group {
const g = new THREE.Group();
const bodyMat = new THREE.MeshStandardMaterial({ color: livery.fuselage || '#ffffff', roughness: 0.35, metalness: 0.25 });
const tailMat = new THREE.MeshStandardMaterial({ color: livery.tail || '#e11d48', roughness: 0.4 });
const wingMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45, metalness: 0.3 });
const accentMat = new THREE.MeshStandardMaterial({ color: livery.accent || '#38bdf8', roughness: 0.35 });
const isHeavy = shape === 'heavy';
const isHeli = shape === 'heli';
const len = isHeavy ? 2.6 : shape === 'regional' || shape === 'prop' ? 1.6 : 2.1;
const rad = isHeavy ? 0.24 : 0.17;
const fuse = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.85, rad, len, 16), bodyMat);
fuse.rotation.x = Math.PI / 2;
g.add(fuse);
const nose = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.85, 16, 12), accentMat);
nose.position.z = len * 0.5;
g.add(nose);
if (isHeli) {
const rotor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.03, 0.12), wingMat);
rotor.position.y = rad + 0.14;
g.add(rotor);
const boom = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.3), tailMat);
boom.position.z = -len * 0.65;
g.add(boom);
return g;
}
const span = isHeavy ? 2.8 : shape === 'prop' ? 1.9 : 2.2;
const wing = new THREE.Mesh(new THREE.BoxGeometry(span, 0.04, 0.36), wingMat);
wing.position.set(0, -0.02, 0.1);
g.add(wing);
const hStab = new THREE.Mesh(new THREE.BoxGeometry(span * 0.38, 0.03, 0.2), wingMat);
hStab.position.set(0, 0.04, -len * 0.45);
g.add(hStab);
const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.05, isHeavy ? 0.58 : 0.44, 0.34), tailMat);
vFin.position.set(0, isHeavy ? 0.3 : 0.22, -len * 0.42);
g.add(vFin);
return g;
}
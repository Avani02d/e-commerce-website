import * as THREE from "three";
import { contactShadow, heightTexture, lathe, mergeByMaterial, seeded, smoothProfile } from "./shared.js";

/**
 * Palm Bluetooth Speaker, modelled in code from its catalog pictures (palm-bluetooth-speaker-1 to -3):
 * a disc 8.5 cm wide and 4.5 cm deep with a woven front, silicone band, three buttons and a cord loop.
 * The pictures do not show the back, so it is a plain continuation of the band.
 *
 * Axes: x = width, y = up, the woven front faces +z. The disc has a radius of 1.
 */
const FLOOR = -1.042;
const FACE = 0.885;
const CELLS = 8; // threads in one repeat of the weave
const BUTTON_ANGLES = [-0.3, 0, 0.3];
const EYELET_ANGLE = 0.38;

const DETAIL = {
  high: { around: 129, curve: 26, cord: 120, cordSides: 14, texture: 256 },
  low: { around: 73, curve: 16, cord: 64, cordSides: 9, texture: 128 }
};

/** Threads that pass over and under each other, with dark gaps where they cross. */
function weave(cells, seed) {
  const rand = seeded(seed);
  const shade = Array.from({ length: cells * cells }, () => 0.75 + rand() * 0.25);
  const round = (f) => Math.sqrt(Math.max(0, 1 - ((f - 0.5) / 0.43) ** 2));
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * cells;
    const y = (((v % 1) + 1) % 1) * cells;
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const flat = round(y - iy) * (0.58 + 0.42 * Math.cos(Math.PI * (x - 0.5 + iy)));
    const upright = round(x - ix) * (0.58 - 0.42 * Math.cos(Math.PI * (y - 0.5 + ix)));
    return (0.1 + 0.9 * Math.max(flat, upright)) * shade[iy * cells + ix];
  };
}

export function* steps({ detail = "high" } = {}) {
  const q = DETAIL[detail] || DETAIL.high;
  const cloth = heightTexture(q.texture, weave(CELLS, 219), 1, 1);
  yield;
  const plait = weave(4, 77);
  const braid = heightTexture(128, (u, v) => plait(u + v, u - v), 10, 1);
  yield;
  const silicone = new THREE.MeshStandardMaterial({ color: 0x8a5949, roughness: 0.6 });
  const fabric = new THREE.MeshStandardMaterial({ color: 0xb27460, map: cloth, bumpMap: cloth, bumpScale: 2.2, roughness: 0.86 });
  const cord = new THREE.MeshStandardMaterial({ color: 0x6a564c, map: braid, bumpMap: braid, bumpScale: 1.6, roughness: 0.85 });
  const groove = new THREE.MeshStandardMaterial({ color: 0x4e2c22, roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d1310, roughness: 0.95 });

  const parts = new THREE.Group();
  const disc = new THREE.Group();
  disc.rotation.x = Math.PI / 2; // turned shapes point up; the speaker faces forward
  parts.add(disc);
  const band = smoothProfile([[0.72, -0.5], [0.83, -0.47], [0.925, -0.37], [0.98, -0.2], [1, -0.02], [0.99, 0.16], [0.955, 0.32], [0.918, 0.42], [0.9, 0.452]], q.curve);
  disc.add(new THREE.Mesh(lathe([[0.001, -0.51], [0.5, -0.51], ...band, [0.893, 0.457], [0.887, 0.452], [0.884, 0.435]], q.around), silicone));
  disc.add(new THREE.Mesh(lathe([[FACE + 0.002, 0.434], [FACE - 0.006, 0.434]], q.around), dark));

  // Fabric: a very slight dome, with the weave laid flat across it.
  const front = lathe([[FACE, 0.436], [FACE - 0.012, 0.452], [0.84, 0.466], [0.72, 0.484], [0.5, 0.5], [0.25, 0.508], [0.001, 0.51]], q.around);
  const { position, uv } = front.attributes;
  for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i) * 3.9, -position.getZ(i) * 3.9);
  disc.add(new THREE.Mesh(front, fabric));
  yield;

  /** Something that stands on the edge of the disc, `angle` from the top. */
  const onEdge = (geometry, material, angle, radius, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(Math.sin(angle) * radius, Math.cos(angle) * radius, z);
    mesh.rotation.z = -angle;
    parts.add(mesh);
  };
  const button = [[0.099, -0.04], [0.099, 0.006], [0.0965, 0.014], [0.089, 0.0195], [0.06, 0.021], [0.001, 0.0215]];
  for (const angle of BUTTON_ANGLES) {
    onEdge(lathe(button, 41), silicone, angle, 0.998, 0.03);
    onEdge(lathe([[0.104, -0.02], [0.104, 0.0035], [0.09, 0.0035]], 41), groove, angle, 0.995, 0.03);
  }
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(lathe([[0.001, 0], [0.03, 0.003], [0.05, 0.014], [0.062, 0.035], [0.066, 0.07], [0.066, 0.3]], 33), silicone);
    foot.position.set(side * 0.38, FLOOR, 0.17);
    parts.add(foot);
  }

  // Eyelet and cord loop, on the right as seen from the front.
  const edge = Math.PI / 2 - EYELET_ANGLE;
  onEdge(lathe([[0.135, -0.05], [0.132, 0.012], [0.122, 0.036], [0.105, 0.045], [0.088, 0.038], [0.08, 0.02], [0.079, -0.03]], 41), silicone, edge, 0.99, 0);
  onEdge(lathe([[0.085, -0.002], [0.001, -0.001]], 33), dark, edge, 0.995, 0);
  const loop = new THREE.CatmullRomCurve3([
    [0.87, 0.35, 0.03], [0.98, 0.395, 0.035], [1.1, 0.385, 0.045], [1.23, 0.27, 0.05], [1.35, 0.06, 0.045], [1.44, -0.17, 0.03],
    [1.455, -0.34, 0.01], [1.37, -0.42, -0.005], [1.265, -0.36, -0.015], [1.21, -0.18, -0.03], [1.155, 0.05, -0.04], [1.075, 0.24, -0.045], [0.97, 0.335, -0.035], [0.87, 0.33, -0.03]
  ].map((p) => new THREE.Vector3(...p)));
  parts.add(new THREE.Mesh(new THREE.TubeGeometry(loop, q.cord, 0.041, q.cordSides), cord));
  yield;

  const product = new THREE.Group();
  product.name = "PalmBluetoothSpeaker";
  product.add(...(yield* mergeByMaterial(parts)));
  const shadow = contactShadow(FLOOR, [[0.02, 0.01, 0.3, 0.17, 0.42], [0, 0, 0.17, 0.08, 0.6], [-0.095, 0.0425, 0.03, 0.03, 0.7], [0.095, 0.0425, 0.03, 0.03, 0.7]]);
  if (shadow) product.add(shadow);
  return product;
}

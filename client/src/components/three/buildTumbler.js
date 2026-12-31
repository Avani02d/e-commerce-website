import * as THREE from "three";
import { contactShadow, gridGeometry, heightTexture, lathe, mergeByMaterial, seeded, smoothProfile } from "./shared.js";

/**
 * Insulated Travel Tumbler, modelled in code from its catalog pictures (insulated-travel-tumbler-1 to -3):
 * 19 cm tall, 7.5 cm wide, powder-coated body, copper ring, press-on lid with a sliding opening.
 * Below the opening the model is simply dark: the pictures do not show the inside.
 *
 * Axes: y = up, the opening faces +z.
 */
const FLOOR = -1.15;
const H = 2.3;
const R = 0.454;
const LID_FLOOR = 0.977; // the sunken top of the lid, as a part of the height
const SLOT = { width: 0.8 * R, depth: 0.36 * R, z: 0.47 * R, corner: 0.09 * R };
const TRAVEL = 0.36 * SLOT.width;

const DETAIL = {
  high: { around: 145, curve: 14, texture: 256 },
  low: { around: 73, curve: 9, texture: 128 }
};

const at = (points) => points.map(([r, h]) => [r * R, FLOOR + h * H]);

function roundedRect(width, depth, corner, cy = 0) {
  const s = new THREE.Path();
  const x = width / 2;
  const y = depth / 2;
  s.moveTo(-x + corner, cy - y);
  s.lineTo(x - corner, cy - y);
  s.absarc(x - corner, cy - y + corner, corner, -Math.PI / 2, 0);
  s.lineTo(x, cy + y - corner);
  s.absarc(x - corner, cy + y - corner, corner, 0, Math.PI / 2);
  s.lineTo(-x + corner, cy + y);
  s.absarc(-x + corner, cy + y - corner, corner, Math.PI / 2, Math.PI);
  s.lineTo(-x, cy - y + corner);
  s.absarc(-x + corner, cy - y + corner, corner, Math.PI, Math.PI * 1.5);
  return s;
}

/** Fine bumps of powder coat: smoothed noise that repeats without a seam. */
function powder(size, seed) {
  const cells = size / 4;
  const rand = seeded(seed);
  const grid = Array.from({ length: cells * cells }, rand);
  const value = (x, y) => grid[((y + cells) % cells) * cells + ((x + cells) % cells)];
  return (u, v) => {
    const x = u * cells;
    const y = v * cells;
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [x - ix, y - iy].map((t) => t * t * (3 - 2 * t));
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(value(ix, iy), value(ix + 1, iy), fx), THREE.MathUtils.lerp(value(ix, iy + 1), value(ix + 1, iy + 1), fx), fy);
  };
}

export function* steps({ detail = "high" } = {}) {
  const q = DETAIL[detail] || DETAIL.high;
  const coat = heightTexture(q.texture, powder(q.texture, 641), 11, 17);
  yield;
  const rand = seeded(83);
  const lines = Array.from({ length: 128 }, () => 0.55 + rand() * 0.45);
  const brushed = heightTexture(128, (u, v) => lines[Math.floor(v * 128) % 128], 1, 1);
  yield;
  const body = new THREE.MeshStandardMaterial({ color: 0x3f3f41, metalness: 0.12, roughness: 0.56, bumpMap: coat, bumpScale: 0.16 });
  const plastic = new THREE.MeshStandardMaterial({ color: 0x333335, roughness: 0.6, bumpMap: coat, bumpScale: 0.07 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xc99a82, metalness: 0.9, roughness: 0.46, roughnessMap: brushed });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9b6b1, metalness: 1, roughness: 0.44, roughnessMap: brushed });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.9, side: THREE.DoubleSide });

  const parts = new THREE.Group();
  const turn = (points, material) => parts.add(new THREE.Mesh(lathe(points, q.around), material));
  turn(at([[0.001, 0.006], [0.6, 0.006], [0.655, 0.001], [0.68, 0], [0.7, 0.002], [0.71, 0.007], [0.714, 0.014], [0.722, 0.044]]), steel);
  // Body: straight, with a small rounded shoulder at both ends.
  turn(at([[0.722, 0.044], [0.732, 0.0445], [0.7365, 0.0465], [0.7385, 0.05], [0.792, 0.25], [0.86, 0.5], [0.926, 0.74], [0.955, 0.85], [0.976, 0.855], [0.976, 0.8575], [0.973, 0.8595], [0.965, 0.8605]].map(([r, h]) => (h > 0.05 && h < 0.855 ? [0.7385 + (0.977 - 0.7385) * ((h - 0.05) / 0.805), h] : [r, h]))), body);
  turn(at([[0.96, 0.861], [0.99, 0.8612], [0.994, 0.8625], [0.996, 0.866], [0.998, 0.88], [0.996, 0.8835], [0.99, 0.8848], [0.96, 0.885]]), copper);
  yield;

  // Lid: upright side, a wide round shoulder, then a sunken top.
  const side = at([[0.96, 0.8855], [0.986, 0.8862], [0.99, 0.889], [0.991, 0.92]]);
  const shoulder = smoothProfile(at([[0.991, 0.92], [0.989, 0.945], [0.972, 0.972], [0.935, 0.991], [0.89, 0.999], [0.85, 0.996], [0.815, 0.986], [0.785, 0.979], [0.76, LID_FLOOR]]), q.curve * 2);
  turn([...side, ...shoulder.slice(1)], plastic);
  const top = new THREE.Shape();
  top.absarc(0, 0, 0.7602 * R, 0, Math.PI * 2);
  const slot = roundedRect(SLOT.width, SLOT.depth, SLOT.corner, -SLOT.z);
  top.holes.push(slot);
  const lid = new THREE.Mesh(new THREE.ShapeGeometry(top, q.around >> 1), plastic);
  lid.rotation.x = -Math.PI / 2;
  lid.position.y = FLOOR + LID_FLOOR * H;
  parts.add(lid);
  yield;

  // Edge of the opening and the darkness under it.
  const edge = slot.getPoints(8);
  const rim = lid.position.y;
  const wall = (from, to, material) => parts.add(new THREE.Mesh(gridGeometry(2, edge.length, (r, c) => [edge[c].x, r ? to : from, -edge[c].y]), material));
  const inner = plastic.clone();
  inner.side = THREE.DoubleSide;
  wall(rim, rim - 0.022, inner);
  wall(rim - 0.022, rim - 0.12, dark);
  const well = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(edge)), dark);
  well.rotation.x = -Math.PI / 2;
  well.position.y = rim - 0.12;
  parts.add(well);

  const bevel = 0.006;
  const plate = new THREE.ExtrudeGeometry(new THREE.Shape(roundedRect(SLOT.width * 0.95 - bevel * 2, SLOT.depth * 0.9 - bevel * 2, SLOT.corner * 0.8).getPoints(8)), { depth: 0.012, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 8 });
  const slider = new THREE.Mesh(plate, plastic.clone());
  slider.name = "Slider";
  slider.rotation.x = -Math.PI / 2;
  slider.position.set(0, rim - 0.0205 - bevel, SLOT.z);
  slider.castShadow = true;
  slider.receiveShadow = true;
  yield;

  const product = new THREE.Group();
  product.name = "InsulatedTravelTumbler";
  product.add(...(yield* mergeByMaterial(parts)), slider);
  const shadow = contactShadow(FLOOR, [[0.01, 0.01, 0.16, 0.16, 0.5], [0, 0, 0.1, 0.1, 0.8]]);
  if (shadow) product.add(shadow);
  // The slider moves sideways and partly under the lid, as in the close-up picture.
  product.userData.set = (part, value) => {
    if (part === "lid") slider.position.x = TRAVEL * value;
  };
  return product;
}

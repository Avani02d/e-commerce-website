import * as THREE from "three";
import { contactShadow, gridGeometry, heightTexture, lathe, mergeByMaterial, seeded, smoothProfile } from "./shared.js";

/**
 * Ceramic Pour-Over Mug, modelled in code from the two catalog pictures (ceramic-pour-over-mug-1.webp
 * and -2.webp): 9 cm tall, 8.5 cm wide, speckled glaze, bare clay foot, strap handle.
 *
 * Axes: y = up, the handle points along +x.
 */
const FLOOR = -0.96;
const R = 0.87;
const H = 1.85;
const GLAZE_EDGE = 0.085; // where the glaze stops above the table, as a part of the height

const DETAIL = {
  high: { around: 145, wall: 76, handle: 72, strap: 33, texture: 1024 },
  low: { around: 73, wall: 44, handle: 40, strap: 21, texture: 512 }
};

/** Off-white glaze with iron specks. Drawn with wrap-around, so no seam shows. */
function glazeTexture(size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const rand = seeded(5519);
  const at = (x, y, draw) => {
    for (const dx of [0, size]) for (const dy of [0, size]) {
      ctx.save();
      ctx.translate(x - dx, y - dy);
      draw();
      ctx.restore();
    }
  };
  ctx.fillStyle = "#fbf8f1";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i += 1) {
    const r = size * (0.04 + rand() * 0.12);
    const warm = rand() > 0.5;
    at(rand() * size, rand() * size, () => {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, warm ? "rgba(214,196,166,0.13)" : "rgba(255,255,255,0.22)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    });
  }
  const specks = 1500;
  for (let i = 0; i < specks; i += 1) {
    const big = rand() > 0.94;
    const r = (size / 1024) * (big ? 1.3 + rand() * 1.3 : 0.4 + rand() * 0.9);
    const alpha = big ? 0.45 + rand() * 0.3 : 0.15 + rand() * 0.35;
    const stretch = 0.7 + rand() * 0.9;
    at(rand() * size, rand() * size, () => {
      ctx.scale(1, stretch);
      ctx.fillStyle = `rgba(${big ? "104,74,46" : "128,98,66"},${alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Colours every vertex with `shade(x, y, z)`, a multiplier for the glaze: thin glaze is browner, deep parts darker. */
function tint(geometry, shade) {
  const p = geometry.attributes.position;
  const colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) colour.set(shade(p.getX(i), p.getY(i), p.getZ(i), i), i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  return geometry;
}

const rise = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b);
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const scale = (points) => points.map(([r, h]) => [r * R, FLOOR + h * H]);

const THIN = [0.8, 0.63, 0.47];

export function* steps({ detail = "high" } = {}) {
  const q = DETAIL[detail] || DETAIL.high;
  const parts = new THREE.Group();
  const map = glazeTexture(q.texture);
  yield;
  const glaze = new THREE.MeshPhysicalMaterial({ color: 0xbcb6a8, map, vertexColors: true, roughness: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.42 });
  const rand = seeded(77);
  const clayGrain = heightTexture(128, () => 0.55 + rand() * 0.45, 14, 2);
  const clay = new THREE.MeshStandardMaterial({ color: 0xa27a60, roughness: 0.95, roughnessMap: clayGrain, bumpMap: clayGrain, bumpScale: 0.6 });

  // Outside wall, over the lip and down the inside.
  const outside = smoothProfile(scale([[0.748, GLAZE_EDGE], [0.835, 0.17], [0.905, 0.29], [0.948, 0.44], [0.972, 0.6], [0.988, 0.78], [0.999, 0.93]]), Math.round(q.wall * 0.42));
  const lip = smoothProfile(scale([[0.999, 0.93], [1.0, 0.962], [0.99, 0.988], [0.966, 1], [0.94, 0.99], [0.924, 0.965]]), Math.round(q.wall * 0.2));
  const inside = smoothProfile(scale([[0.924, 0.965], [0.905, 0.75], [0.868, 0.5], [0.77, 0.29], [0.6, 0.165], [0.4, 0.112], [0.001, 0.1]]), Math.round(q.wall * 0.38));
  const wall = [...outside, ...lip.slice(1), ...inside.slice(1)];
  const crest = outside.length + Math.round(lip.length / 2);
  const cols = q.around;
  const body = lathe(wall, cols);
  // The pattern follows the length of the wall, so specks stay round.
  let run = 0;
  const along = wall.map((p, i) => (i ? (run += Math.hypot(p[0] - wall[i - 1][0], p[1] - wall[i - 1][1])) : 0));
  for (let i = 0; i < body.attributes.uv.count; i += 1) body.attributes.uv.setXY(i, body.attributes.uv.getX(i) * 2, along[Math.floor(i / cols)] / 2.73);
  tint(body, (x, y, z, i) => {
    const row = Math.floor(i / cols);
    const h = (y - FLOOR) / H;
    const wave = 0.012 * Math.sin(Math.atan2(x, z) * 5) + 0.008 * Math.sin(Math.atan2(x, z) * 11 + 1);
    if (row <= crest) return blend(blend([1, 1, 1], THIN, 0.55 * rise(0.955 + wave, 1, h)), THIN, 0.7 * (1 - rise(GLAZE_EDGE, GLAZE_EDGE + 0.018, h)));
    const depth = 0.95 - 0.42 * (1 - rise(0.1, 0.97, h));
    return blend([depth, depth * 0.985, depth * 0.96], THIN, 0.5 * rise(0.965 + wave, 1, h));
  });
  parts.add(new THREE.Mesh(body, glaze));
  yield;

  const foot = smoothProfile(scale([[0.001, 0.012], [0.5, 0.012], [0.575, 0.002], [0.625, 0], [0.655, 0.012], [0.7, 0.045], [0.744, GLAZE_EDGE], [0.735, GLAZE_EDGE + 0.004]]), 26);
  parts.add(new THREE.Mesh(lathe(foot, cols), clay));
  yield;

  // Strap handle: a flat oval swept along the curve seen in the pictures, wider where it joins the wall.
  const path = new THREE.CatmullRomCurve3(
    [[0.94, 0.85], [1.08, 0.866], [1.3, 0.872], [1.5, 0.815], [1.635, 0.69], [1.665, 0.55], [1.585, 0.425], [1.42, 0.325], [1.2, 0.253], [1.0, 0.212], [0.86, 0.2], [0.755, 0.197]].map(([x, h]) => new THREE.Vector3(x * R, FLOOR + h * H, 0)),
    false,
    "centripetal"
  );
  const rows = q.handle;
  const centre = new THREE.Vector3();
  const along3 = new THREE.Vector3();
  const strap = gridGeometry(rows, q.strap, (r, c) => {
    const t = r / (rows - 1);
    path.getPointAt(t, centre);
    path.getTangentAt(t, along3);
    const join = 1 + 0.2 * (1 - rise(0, 0.2, t)) + 0.45 * (1 - rise(0, 0.075, t)) + 0.22 * rise(0.75, 0.95, t) + 0.45 * rise(0.89, 0.975, t);
    const a = (c / (q.strap - 1)) * Math.PI * 2;
    const wide = 0.135 * join;
    const thick = 0.08 * (1 + (join - 1) * 0.7);
    // Slightly squared oval, like a pulled strap of clay.
    const ca = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.82;
    const sa = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.82;
    return [centre.x - along3.y * thick * ca, centre.y + along3.x * thick * ca, wide * sa];
  });
  for (let i = 0; i < strap.attributes.uv.count; i += 1) strap.attributes.uv.setXY(i, strap.attributes.uv.getX(i) * 0.28 + 0.4, strap.attributes.uv.getY(i) * 0.95);
  // Glaze runs thin on the edges of the strap and pools darker at the joints.
  tint(strap, (x, y, z, i) => {
    const t = Math.floor(i / q.strap) / (rows - 1);
    const joint = Math.max(1 - rise(0, 0.07, t), rise(0.93, 1, t));
    return blend(blend([1, 1, 1], THIN, 0.22 * rise(0.105, 0.135, Math.abs(z))), [0.72, 0.66, 0.56], joint * 0.55);
  });
  parts.add(new THREE.Mesh(strap, glaze));
  yield;

  const product = new THREE.Group();
  product.name = "CeramicPourOverMug";
  product.add(...(yield* mergeByMaterial(parts)));
  const shadow = contactShadow(FLOOR, [[0.01, 0.01, 0.27, 0.27, 0.5], [0, 0, 0.17, 0.17, 0.75], [0.2, 0.01, 0.2, 0.09, 0.16]]);
  if (shadow) product.add(shadow);
  return product;
}

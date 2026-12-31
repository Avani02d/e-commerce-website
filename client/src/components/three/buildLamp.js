import * as THREE from "three";
import { contactShadow, heightTexture, lathe, mergeByMaterial, seeded, smoothProfile } from "./shared.js";

/**
 * Minimal Desk Lamp, modelled in code from the two catalog pictures (minimal-desk-lamp-1.webp and -2.webp):
 * 45 cm tall, black powder coat, brass joint. Only what the pictures show is modelled. The opening
 * shows a plain light disc, because the pictures do not show what is behind it.
 *
 * Axes: y = up, the lamp leans in the x-y plane, the shade points to -x.
 */
const FLOOR = -1.2;
const BASE_X = 0.36;
const FOOT = new THREE.Vector3(0.53, FLOOR + 0.15, 0); // where the arm meets the base
const ARM_END = new THREE.Vector3(0.07, 0.47, 0);
const PIVOT = new THREE.Vector3(0.02, 0.645, 0);
const SHADE = { radius: 0.29, length: 0.92, wall: 0.014, centre: new THREE.Vector3(-0.395, 0.71, 0), lean: -0.365 };
const TILT = -0.5; // radians the shade turns up when raised

const DETAIL = {
  high: { around: 97, small: 41, knurl: 81 },
  low: { around: 57, small: 25, knurl: 49 }
};

/** Cylinder with a small rounded edge at both ends, standing on y = 0. */
function roundedRod(radius, length, cols, edge = 0.01, ridges = 0) {
  const p = [[0.0005, 0], [radius - edge, 0], [radius - edge * 0.3, edge * 0.3], [radius, edge], [radius, length - edge], [radius - edge * 0.3, length - edge * 0.3], [radius - edge, length], [0.0005, length]];
  // Flat faces and the wall get their own points, so their shading stays flat.
  const profile = p.flatMap(([r, y], i) => {
    const next = p[i + 1];
    if (!next || Math.hypot(next[0] - r, next[1] - y) < edge * 2) return [[r, y]];
    return [[r, y], [r + (next[0] - r) * 0.04, y + (next[1] - y) * 0.04], [r + (next[0] - r) * 0.96, y + (next[1] - y) * 0.96]];
  });
  return lathe(profile, cols, ridges);
}

function between(geometry, from, to, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

/** Warm light on the table: a soft spot that is only visible while the lamp is on. */
function lightPool() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,214,150,0.62)");
  g.addColorStop(0.35, "rgba(255,214,150,0.4)");
  g.addColorStop(0.7, "rgba(255,214,150,0.12)");
  g.addColorStop(1, "rgba(255,214,150,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = FLOOR + 0.002;
  pool.name = "LightPool";
  return pool;
}

export function* steps({ detail = "high" } = {}) {
  const q = DETAIL[detail] || DETAIL.high;
  const rand = seeded(311);
  const grain = heightTexture(128, () => 0.8 + rand() * 0.2, 5, 5);
  const black = new THREE.MeshStandardMaterial({ color: 0x313133, metalness: 0.1, roughness: 0.56, roughnessMap: grain });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb79a63, metalness: 1, roughness: 0.36 });
  const lining = new THREE.MeshStandardMaterial({ color: 0x9a7038, metalness: 0.35, roughness: 0.6, emissive: 0xffa64d, emissiveIntensity: 0.28, side: THREE.DoubleSide });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.9, emissive: 0xffdca0, emissiveIntensity: 1.5 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.8 });
  yield;

  const fixed = new THREE.Group();
  const base = new THREE.Mesh(roundedRod(0.42, 0.15, q.around, 0.014), black);
  base.position.set(BASE_X, FLOOR, 0);
  fixed.add(base);
  const ring = new THREE.Mesh(roundedRod(0.074, 0.02, q.small, 0.005), black);
  ring.position.copy(FOOT);
  const arm = ARM_END.clone().sub(FOOT);
  fixed.add(ring, between(roundedRod(0.044, arm.length() + 0.02, q.small, 0.006), FOOT.clone().addScaledVector(arm, -0.012), ARM_END, black));
  yield;

  // Brass: a grip ring at the end of the arm and the post above it.
  const up = arm.clone().normalize();
  const point = (d) => ARM_END.clone().addScaledVector(up, d);
  fixed.add(between(roundedRod(0.056, 0.075, q.knurl, 0.006, 0.045), point(-0.005), point(1), brass));
  fixed.add(between(roundedRod(0.048, 0.155, q.small, 0.008), point(0.066), point(1), brass));

  // The cable leaves the base at the back and fades out, as it leaves the picture there.
  const cable = new THREE.CatmullRomCurve3([[0.74, 0.05, -0.02], [0.92, 0.045, -0.05], [1.15, 0.018, -0.16], [1.42, 0.018, -0.42], [1.55, 0.018, -0.8]].map(([x, y, z]) => new THREE.Vector3(x, FLOOR + y, z)));
  const tube = new THREE.TubeGeometry(cable, 40, 0.018, 10);
  const fade = new Float32Array(tube.attributes.position.count * 4).fill(1);
  for (let i = 0; i < tube.attributes.position.count; i += 1) fade[i * 4 + 3] = 1 - THREE.MathUtils.smoothstep(tube.attributes.uv.getX(i), 0.55, 1);
  tube.setAttribute("color", new THREE.BufferAttribute(fade, 4));
  const cord = new THREE.Mesh(tube, new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.8, vertexColors: true, transparent: true }));
  const relief = new THREE.Mesh(roundedRod(0.026, 0.05, q.small, 0.006), rubber);
  relief.position.set(BASE_X + 0.41, FLOOR + 0.05, -0.02);
  relief.rotation.z = -Math.PI / 2;
  fixed.add(relief);
  yield;

  // Shade, built upright around its own centre, then leaned. Everything here turns with the joint.
  const { radius, length, wall } = SHADE;
  const half = length / 2;
  const shade = new THREE.Group();
  const shell = [
    [0.0005, half], [radius * 0.5, half], [radius - 0.03, half], [radius - 0.012, half - 0.003], [radius - 0.003, half - 0.012], [radius, half - 0.03],
    [radius, half * 0.5], [radius, 0], [radius, -half * 0.5], [radius, -half + 0.012], [radius - 0.002, -half + 0.003], [radius - wall / 2, -half], [radius - wall, -half + 0.004]
  ];
  // Listed from the top; a wall has to run upwards to face outwards.
  shade.add(new THREE.Mesh(lathe(shell.reverse(), q.around), black));
  shade.add(new THREE.Mesh(lathe([[radius - wall, -half + 0.004], [radius - wall, -half + 0.03], [radius - wall, -half + 0.07], [radius - wall, -half + 0.1]], q.around), lining));
  shade.add(new THREE.Mesh(lathe(smoothProfile([[0.0005, -half + 0.085], [radius * 0.6, -half + 0.088], [radius - wall, -half + 0.095]], 8), q.around), lamp));
  // Mounting plate with two screws, on the side that faces the arm.
  const plate = new THREE.Mesh(roundedRod(0.085, 0.018, q.small, 0.005), brass);
  plate.scale.set(1.45, 1, 0.62);
  const mount = new THREE.Group();
  mount.add(plate);
  for (const s of [-1, 1]) {
    const screw = new THREE.Mesh(roundedRod(0.017, 0.012, 17, 0.005), brass);
    screw.position.set(s * 0.09, 0.016, 0);
    mount.add(screw);
  }
  mount.rotation.z = -Math.PI / 2;
  mount.position.set(radius - 0.004, 0.02, 0);
  shade.add(mount);
  shade.rotation.z = SHADE.lean;
  shade.position.copy(SHADE.centre).sub(PIVOT);
  shade.updateMatrixWorld(true);
  const onPlate = new THREE.Vector3(radius, 0.02, 0).applyMatrix4(shade.matrixWorld);
  const head = new THREE.Group();
  const ORIGIN = new THREE.Vector3();
  head.add(shade, between(roundedRod(0.036, onPlate.length() + 0.01, q.small, 0.006), ORIGIN, onPlate, brass));
  const pin = new THREE.Mesh(roundedRod(0.034, 0.13, q.small, 0.008), brass);
  pin.rotation.x = Math.PI / 2;
  pin.position.z = -0.065;
  head.add(pin);
  yield;

  const product = new THREE.Group();
  product.name = "MinimalDeskLamp";
  product.add(...(yield* mergeByMaterial(fixed)), cord);
  const joint = new THREE.Group();
  joint.name = "Shade";
  joint.position.copy(PIVOT);
  joint.add(...(yield* mergeByMaterial(head)));
  product.add(joint);

  const shadow = contactShadow(FLOOR, [[BASE_X / 4, 0, 0.17, 0.17, 0.5], [BASE_X / 4, 0, 0.115, 0.115, 0.75], [-0.08, 0, 0.24, 0.16, 0.12]]);
  if (shadow) product.add(shadow);
  const pool = lightPool();
  if (pool) product.add(pool);

  // Where the beam meets the table follows the shade.
  const values = { light: 1, tilt: 0 };
  const beam = new THREE.Vector3();
  const mouth = new THREE.Vector3();
  product.userData.set = (part, value) => {
    values[part] = value;
    joint.rotation.z = TILT * values.tilt;
    const angle = SHADE.lean + joint.rotation.z;
    beam.set(Math.sin(angle), -Math.cos(angle), 0);
    mouth.copy(SHADE.centre).sub(PIVOT).applyAxisAngle(new THREE.Vector3(0, 0, 1), joint.rotation.z).add(PIVOT).addScaledVector(beam, half);
    const distance = (FLOOR - mouth.y) / beam.y;
    if (pool) {
      const spread = 1.1 + distance * 0.75;
      pool.position.x = mouth.x + beam.x * distance;
      pool.scale.set(spread * (1 + Math.abs(beam.x) * 0.9), spread, 1);
      pool.material.opacity = values.light * Math.min(1, 1.7 / distance);
      pool.visible = values.light > 0.01;
    }
    lamp.emissiveIntensity = 1.5 * values.light;
    lining.emissiveIntensity = 0.28 * values.light;
  };
  product.userData.set("light", 1);
  return product;
}

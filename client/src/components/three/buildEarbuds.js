import * as THREE from "three";
import { contactShadow, gridGeometry, lathe, mergeByMaterial, smoothProfile } from "./shared.js";

/**
 * Pocket Wireless Earbuds, modelled in code from their catalog pictures (pocket-wireless-earbuds-1 to -3):
 * a pebble-shaped case 5 cm wide and 2.5 cm tall with a hinged lid, and two round earbuds without stems.
 * Only what the pictures show is modelled: the earbuds stay in the case, because no picture shows it empty.
 *
 * Axes: x = width, y = up, the status light faces +z.
 */
const HALF_WIDTH = 1.1;
const HALF_DEPTH = 0.7;
const FLOOR = -0.55;
const SEAM = 0.045;
const HINGE_Z = -HALF_DEPTH + 0.004;
const LID_OPEN = -1.3; // radians
const POWER = 2 / 2.35; // between an ellipse and a rounded box

const DETAIL = {
  high: { around: 145, curve: 24, bud: 65 },
  low: { around: 81, curve: 14, bud: 37 }
};

/** A pebble: each [inset, height] of the profile is the outline moved inwards by the inset. */
function shell(profile, cols, shape) {
  const bend = (v) => Math.sign(v) * Math.abs(v) ** POWER;
  return gridGeometry(profile.length, cols, (r, c) => {
    const a = (c / (cols - 1)) * Math.PI * 2;
    const [inset, y] = profile[r];
    const x = bend(Math.sin(a)) * (HALF_WIDTH - inset);
    const z = bend(Math.cos(a)) * (HALF_DEPTH - inset);
    return [x, shape ? shape(x, y, r) : y, z];
  });
}

/** Points a shape that stands upright along a direction. */
function aim(object, direction) {
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  return object;
}

export function* steps({ detail = "high" } = {}) {
  const q = DETAIL[detail] || DETAIL.high;
  const plastic = new THREE.MeshStandardMaterial({ color: 0x837f79, roughness: 0.56 });
  const tip = new THREE.MeshStandardMaterial({ color: 0xb0aeaa, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x35312d, roughness: 0.9 });
  const light = new THREE.MeshStandardMaterial({ color: 0xfff6e6, emissive: 0xfff1da, emissiveIntensity: 1.4 });

  // Lower half: outside, rim and the tray the earbuds sit in, as one surface.
  const parts = new THREE.Group();
  const outside = smoothProfile([[0.4, FLOOR], [0.28, -0.525], [0.15, -0.44], [0.06, -0.3], [0.014, -0.13], [0, SEAM - 0.02]], q.curve);
  const rim = [[0.004, SEAM - 0.009], [0.013, SEAM - 0.003], [0.03, SEAM], [0.07, SEAM], [0.082, SEAM - 0.005], [0.09, SEAM - 0.02]];
  const tray = [[0.1, -0.045], [0.12, -0.075], [0.155, -0.093], [0.21, -0.1], [0.3, -0.1], [0.5, -0.1], [HALF_DEPTH, -0.1]];
  parts.add(new THREE.Mesh(shell([[HALF_DEPTH, FLOOR], ...outside, ...rim, ...tray], q.around), plastic));
  yield;

  const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.36, 6, 16), plastic);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0, SEAM + 0.012, -HALF_DEPTH + 0.1);
  parts.add(barrel);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 10), light);
  led.scale.z = 0.35;
  led.position.set(0, -0.14, HALF_DEPTH - 0.013);
  parts.add(led);

  // Earbuds: outer faces look up and forward, tips point to the sides of the case.
  const ball = [];
  for (let i = 0; i <= 12; i += 1) ball.push([Math.max(0.001, 0.325 * Math.sin((i / 12) * (Math.PI / 2))), -0.325 * Math.cos((i / 12) * (Math.PI / 2))]);
  const budProfile = [...ball, ...smoothProfile([[0.325, 0.02], [0.318, 0.09], [0.292, 0.16], [0.262, 0.2]], 9), [0.252, 0.209], [0.235, 0.214], [0.12, 0.218], [0.001, 0.219]];
  const tipProfile = [[0.13, -0.08], [0.13, 0.04], ...smoothProfile([[0.18, 0.03], [0.218, 0.06], [0.23, 0.12], [0.214, 0.19], [0.17, 0.245], [0.122, 0.268]], 16), [0.1, 0.27], [0.088, 0.262], [0.083, 0.24], [0.08, 0.17]];
  for (const side of [-1, 1]) {
    const face = new THREE.Vector3(side * 0.06, 0.74, 0.67).normalize();
    const out = new THREE.Vector3(side, 0.02, -0.2).normalize();
    const bud = new THREE.Group();
    bud.position.set(side * 0.41, 0.085, 0.03);
    bud.add(aim(new THREE.Mesh(lathe(budProfile, q.bud), plastic), face));
    const eartip = aim(new THREE.Group(), out);
    eartip.position.copy(out).multiplyScalar(0.25);
    eartip.add(new THREE.Mesh(lathe(tipProfile, q.bud), tip), new THREE.Mesh(lathe([[0.082, 0.18], [0.001, 0.18]], 25), dark));
    bud.add(eartip);
    parts.add(bud);
  }
  yield;

  // Lid: its hollow, rim and outside, as one surface. The two hollows sit above the earbuds.
  const hollow = [[HALF_DEPTH, 0.47], [0.6, 0.47], [0.5, 0.465], [0.36, 0.445], [0.24, 0.39], [0.15, 0.29], [0.1, 0.17], [0.085, SEAM + 0.03], [0.078, SEAM + 0.01]];
  const lidRim = [[0.068, SEAM + 0.004], [0.03, SEAM + 0.004], [0.013, SEAM + 0.007], [0.004, SEAM + 0.013]];
  const top = smoothProfile([[0, SEAM + 0.024], [0.016, 0.19], [0.07, 0.33], [0.17, 0.44], [0.32, 0.515], [0.5, 0.547], [0.6, 0.551]], q.curve);
  top.push([HALF_DEPTH, 0.551]);
  const ridge = (x, y, row) => (row < 5 ? y - 0.075 * Math.exp(-((x / 0.2) ** 2)) : y);
  const lidParts = new THREE.Group();
  lidParts.add(new THREE.Mesh(shell([...hollow, ...lidRim, ...top], q.around, ridge), plastic));
  lidParts.position.set(0, -SEAM, -HINGE_Z);
  yield;

  const product = new THREE.Group();
  product.name = "PocketWirelessEarbuds";
  const lid = new THREE.Group();
  lid.name = "Lid";
  lid.position.set(0, SEAM, HINGE_Z);
  lid.add(...(yield* mergeByMaterial(lidParts)));
  product.add(...(yield* mergeByMaterial(parts)), lid);
  const shadow = contactShadow(FLOOR, [[0.01, 0.01, 0.36, 0.26, 0.45], [0, 0, 0.24, 0.15, 0.75]]);
  if (shadow) product.add(shadow);
  product.userData.set = (part, value) => {
    if (part === "lid") lid.rotation.x = LID_OPEN * value;
  };
  product.userData.set("lid", 1);
  return product;
}

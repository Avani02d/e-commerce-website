import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Studio Wireless Headphones, modelled in code from the two catalog photographs
 * (studio-wireless-headphones-1.webp and -2.webp). Only parts visible in those photographs
 * are modelled.
 *
 * Axes: x = ear to ear, y = up, z = front (positive) to back. The cups rest on y = FLOOR_Y.
 */
export const FLOOR_Y = -1.24;

const OVAL = 1.2; // cup height divided by cup width
const CUP_CENTER = new THREE.Vector3(0.695, -0.622, 0);
const CUP_TILT = 0.07;

/** Mesh density. "low" is for phones: same silhouette, about a third of the triangles. */
const DETAIL = {
  high: { lathe: 97, cushion: 289, cushionRows: 44, bandCols: 49, crown: 80, arm: 40, creases: 74, creaseWidth: 1, grain: 192 },
  low: { lathe: 65, cushion: 145, cushionRows: 24, bandCols: 29, crown: 36, arm: 18, creases: 38, creaseWidth: 2, grain: 128 }
};

/** Deterministic pseudo-random values, so every visit renders the same product. */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Greyscale height map drawn from a per-pixel function that returns 0..1. */
function heightTexture(size, fn, repeatX, repeatY) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const v = Math.max(0, Math.min(255, Math.round(fn(x / size, y / size) * 255)));
      const i = (y * size + x) * 4;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Tileable leather pebble: distance to the borders between scattered cells. */
function leatherGrain(cells, seed) {
  const rand = seeded(seed);
  const pts = Array.from({ length: cells * cells }, () => [rand(), rand()]);
  return (u, v) => {
    const cx = Math.floor(u * cells);
    const cy = Math.floor(v * cells);
    let near = 9;
    let second = 9;
    for (let oy = -1; oy <= 1; oy += 1) {
      for (let ox = -1; ox <= 1; ox += 1) {
        const p = pts[((cy + oy + cells) % cells) * cells + ((cx + ox + cells) % cells)];
        const dx = cx + ox + p[0] - u * cells;
        const dy = cy + oy + p[1] - v * cells;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < near) {
          second = near;
          near = d;
        } else if (d < second) second = d;
      }
    }
    return Math.min(1, (second - near) * 2.6);
  };
}

/** Joins the first and last column normals of a wrapped surface so no seam shows. */
function weldNormals(geometry, rows, cols) {
  const n = geometry.attributes.normal;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let r = 0; r < rows; r += 1) {
    const i = r * cols;
    const j = i + cols - 1;
    a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, j)).normalize();
    n.setXYZ(i, a.x, a.y, a.z);
    n.setXYZ(j, a.x, a.y, a.z);
  }
}

function gridGeometry(rows, cols, vertex, flip = false) {
  const position = new Float32Array(rows * cols * 3);
  const uv = new Float32Array(rows * cols * 2);
  const index = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const i = r * cols + c;
      position.set(vertex(r, c), i * 3);
      uv[i * 2] = c / (cols - 1);
      uv[i * 2 + 1] = r / (rows - 1);
      if (r < rows - 1 && c < cols - 1) {
        if (flip) index.push(i + cols, i + cols + 1, i + 1, i + cols, i + 1, i);
        else index.push(i, i + 1, i + cols, i + 1, i + cols + 1, i + cols);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  weldNormals(g, rows, cols);
  return g;
}

/** Revolves a [radius, outward] profile around the cup axis into an oval. */
function ovalLathe(profile, side, { cols, displace = null, oval = () => OVAL }) {
  return gridGeometry(
    profile.length,
    cols,
    (r, c) => {
      const a = (c / (cols - 1)) * Math.PI * 2;
      const [radius, out] = profile[r];
      const rad = radius + (displace ? displace(a, r / (profile.length - 1)) : 0);
      return [side * out, rad * oval(radius) * Math.sin(a), rad * Math.cos(a)];
    },
    side < 0
  );
}

function smoothProfile(points, count) {
  return new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)))
    .getSpacedPoints(count - 1)
    .map((p) => [p.x, p.y]);
}

/** Path of the band, from the bottom of the right arm over the crown to the left arm. */
function bandCurve() {
  const pts = [
    [0.934, -0.03],
    [0.932, 0.13]
  ];
  for (let deg = 0; deg <= 180; deg += 7.5) {
    const a = (deg * Math.PI) / 180;
    pts.push([0.93 * Math.cos(a), 0.3 + 0.93 * Math.sin(a)]);
  }
  pts.push([-0.932, 0.13], [-0.934, -0.03]);
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");
  curve.arcLengthDivisions = 400;
  return curve;
}

/** Sweeps a rounded-rectangle section along the band, with softened closed ends. */
function sweepBand(curve, t0, t1, { width, height, offset = () => 0, power = 4, segments = 48, cols = 49, bevel = 0.012 }) {
  const rows = [];
  const length = curve.getLength();
  const b = bevel / length;
  const steps = [
    [t0, 0.0],
    [t0, 0.86],
    [t0 + b * 0.35, 0.95],
    [t0 + b, 1]
  ];
  for (let i = 1; i < segments; i += 1) steps.push([t0 + b + ((t1 - t0 - 2 * b) * i) / segments, 1]);
  steps.push([t1 - b, 1], [t1 - b * 0.35, 0.95], [t1, 0.86], [t1, 0.0]);

  for (const [t, scale] of steps) {
    const p = curve.getPointAt(Math.min(1, Math.max(0, t)));
    const tan = curve.getTangentAt(Math.min(1, Math.max(0, t)));
    const k = (t - t0) / (t1 - t0);
    rows.push({ p, nx: tan.y, ny: -tan.x, w: width(k), h: height(k), o: offset(k), scale });
  }
  const e = 2 / power;
  const se = (v) => Math.sign(v) * Math.abs(v) ** e;
  return gridGeometry(rows.length, cols, (r, c) => {
    const { p, nx, ny, w, h, o, scale } = rows[r];
    const a = (c / (cols - 1)) * Math.PI * 2;
    // Ends shrink by a fixed distance, not a ratio, so thin sections keep crisp edges.
    const inset = scale === 0 ? 0 : 1;
    const ww = inset * (w - (1 - scale) * h);
    const hh = h * scale;
    const n = o + hh * se(Math.sin(a));
    return [p.x + nx * n, p.y + ny * n, ww * se(Math.cos(a))];
  });
}

/** Broad blade yoke: a horseshoe around the drum that narrows into a neck at the top. */
function yokeGeometry() {
  const rad = (d) => (d * Math.PI) / 180;
  const outer = (d) => [0.5 * Math.cos(rad(d)), 0.5 * OVAL * Math.sin(rad(d))];
  const inner = (d) => [0.411 * Math.cos(rad(d)), 0.411 * OVAL * Math.sin(rad(d))];
  const shape = new THREE.Shape();
  const end = -4;
  shape.moveTo(...outer(end));
  for (let d = end + 4; d <= 48; d += 4) shape.lineTo(...outer(d));
  shape.bezierCurveTo(0.21, 0.55, 0.121, 0.58, 0.118, 0.7);
  shape.lineTo(-0.118, 0.7);
  const [lx, ly] = outer(132);
  shape.bezierCurveTo(-0.121, 0.58, -0.21, 0.55, lx, ly);
  for (let d = 136; d <= 180 - end; d += 4) shape.lineTo(...outer(d));
  const drop = 0.052;
  const [ox, oy] = outer(180 - end);
  const [ix, iy] = inner(180 - end);
  shape.bezierCurveTo(ox, oy - drop, ix, iy - drop, ix, iy);
  for (let d = 180 - end - 4; d >= end; d -= 4) shape.lineTo(...inner(d));
  const [ex, ey] = inner(end);
  const [sx, sy] = outer(end);
  shape.bezierCurveTo(ex, ey - drop, sx, sy - drop, sx, sy);

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelOffset: -0.014,
    bevelSegments: 5,
    curveSegments: 20
  });
  // Shape x/y/depth become z/y/outward.
  g.rotateY(Math.PI / 2);
  const smooth = toCreasedNormals(g, Math.PI / 5);
  if (smooth !== g) g.dispose();
  return smooth;
}

function createMaterials(q) {
  const grain = heightTexture(q.grain, leatherGrain(26, 4219), 6.5, 2.6);
  const cushionGrain = grain.clone();
  cushionGrain.repeat.set(12, 2.6);
  cushionGrain.needsUpdate = true;
  const rand = seeded(977);
  const speckle = heightTexture(128, () => 0.82 + rand() * 0.18, 6, 6);

  // Satin anodised graphite: mostly rough, so it reads as coated metal rather than plastic.
  const shell = new THREE.MeshStandardMaterial({ color: 0x605d5a, metalness: 0.7, roughness: 0.47, roughnessMap: speckle });
  const face = new THREE.MeshStandardMaterial({ color: 0x575452, metalness: 0.6, roughness: 0.56, roughnessMap: speckle });
  const collar = new THREE.MeshStandardMaterial({ color: 0x85817e, metalness: 0.95, roughness: 0.36 });
  const copper = new THREE.MeshStandardMaterial({ color: 0x8c5349, metalness: 0.75, roughness: 0.45 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x413a37, metalness: 0, roughness: 0.6, bumpMap: grain, bumpScale: 0.4 });
  const cushion = new THREE.MeshStandardMaterial({ color: 0x3c3532, metalness: 0, roughness: 0.56, bumpMap: cushionGrain, bumpScale: 0.6 });
  const mesh = new THREE.MeshStandardMaterial({ color: 0x14110f, metalness: 0, roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0b0a, metalness: 0, roughness: 0.8 });
  return { shell, face, collar, copper, leather, cushion, mesh, dark };
}

/** Creases that run across the cushion wall and fade out before the seam and the inner lip. */
function cushionCreases(seed, q) {
  const rand = seeded(seed);
  const creases = Array.from({ length: q.creases }, (_, i) => ({
    a: ((i + rand() * 0.8) / q.creases) * Math.PI * 2,
    depth: 0.0018 + rand() * 0.0038,
    width: (0.011 + rand() * 0.013) * q.creaseWidth,
    lean: (rand() - 0.5) * 0.12,
    from: 0.08 + rand() * 0.1,
    to: 0.24 + rand() * 0.16
  }));
  return (a, v) => {
    let d = 0;
    for (const c of creases) {
      if (v < c.from - 0.05 || v > c.to + 0.05) continue;
      let delta = a - c.a - c.lean * v;
      if (delta > Math.PI) delta -= Math.PI * 2;
      else if (delta < -Math.PI) delta += Math.PI * 2;
      if (Math.abs(delta) > c.width * 3) continue;
      const fade = THREE.MathUtils.smoothstep(v, c.from - 0.05, c.from + 0.05) * (1 - THREE.MathUtils.smoothstep(v, c.to - 0.08, c.to + 0.05));
      d -= c.depth * fade * Math.exp(-((delta / c.width) ** 2));
    }
    return d;
  };
}

function* buildCup(side, mats, yokeGeo, q) {
  const lathe = (profile, options) => ovalLathe(profile, side, { cols: q.lathe, ...options });
  const cup = new THREE.Group();
  cup.name = side > 0 ? "CupRight" : "CupLeft";
  cup.position.set(side * CUP_CENTER.x, CUP_CENTER.y, 0);
  cup.rotation.z = side * -CUP_TILT;

  // Flat-faced drum with a fine edge, barely domed.
  const drum = [
    [0.0001, 0.2640], [0.2, 0.2625], [0.34, 0.2590], [0.374, 0.2575], [0.3785, 0.2565], [0.383, 0.2540], [0.3865, 0.2505],
    [0.389, 0.2460], [0.39, 0.2405], [0.39, 0.2340], [0.39, 0.19], [0.39, 0.1]
  ];
  cup.add(new THREE.Mesh(lathe(drum), mats.face));

  // Stepped shell: concave shoulder that opens out to the widest rim.
  const shell = [
    [0.36, 0.14], [0.415, 0.139], [0.424, 0.136], [0.432, 0.129], [0.444, 0.115], [0.46, 0.103], [0.48, 0.0945],
    [0.4995, 0.0885], [0.505, 0.0865], [0.5095, 0.083], [0.5125, 0.078], [0.514, 0.072], [0.5145, 0.06], [0.515, 0.02],
    [0.515, -0.03], [0.5145, -0.035], [0.512, -0.0395], [0.49, -0.045]
  ];
  cup.add(new THREE.Mesh(lathe(shell), mats.shell));

  // Hairline copper seam.
  const seam = [[0.48, -0.04], [0.512, -0.041], [0.5165, -0.046], [0.5165, -0.056], [0.512, -0.061], [0.48, -0.062]];
  const ring = new THREE.Mesh(lathe(seam), mats.copper);
  ring.name = "CopperSeam";
  cup.add(ring);
  yield;

  // Deep over-ear cushion with creased leather.
  const cushionProfile = smoothProfile(
    [
      [0.495, -0.058], [0.52, -0.075], [0.539, -0.125], [0.545, -0.19], [0.534, -0.262], [0.5, -0.322], [0.448, -0.35],
      [0.392, -0.348], [0.343, -0.318], [0.312, -0.262], [0.3, -0.19], [0.303, -0.11], [0.315, -0.07]
    ],
    q.cushionRows
  );
  const cushion = new THREE.Mesh(
    lathe(cushionProfile, { cols: q.cushion, displace: cushionCreases(side > 0 ? 311 : 823, q), oval: (r) => OVAL + (0.545 - r) * 0.35 }),
    mats.cushion
  );
  cushion.name = "Cushion";
  cup.add(cushion);
  yield;

  const scrim = new THREE.Mesh(lathe([[0.34, -0.09], [0.2, -0.1], [0.0001, -0.104]], { oval: () => 1.27 }), mats.mesh);
  cup.add(scrim);

  const yoke = new THREE.Mesh(yokeGeo, mats.shell);
  yoke.scale.x = side;
  yoke.position.x = side * 0.165;
  cup.add(yoke);

  // Microphone slot on the front of the rim.
  const mic = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.022, 4, 10), mats.dark);
  const micAngle = -0.5;
  mic.name = "MicSlot";
  mic.position.set(side * 0.018, 0.513 * OVAL * Math.sin(micAngle), 0.513 * Math.cos(micAngle));
  mic.scale.z = 0.5;
  cup.add(mic);

  // Round port, visible on one cup only in the detail photograph.
  if (side < 0) {
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 18), mats.dark);
    const a = -1.12;
    port.position.set(side * 0.018, 0.512 * OVAL * Math.sin(a), 0.512 * Math.cos(a));
    port.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, Math.sin(a) / OVAL, Math.cos(a)).normalize());
    cup.add(port);
  }
  return cup;
}

/** Soft contact shadow: one tight pool under each cup and a wide, faint one between them. */
function contactShadow() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const pool = (x, y, rx, ry, alpha) => {
    ctx.save();
    ctx.translate(x * size, y * size);
    ctx.scale(rx * size, ry * size);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(22,19,17,${alpha})`);
    g.addColorStop(0.35, `rgba(22,19,17,${alpha * 0.55})`);
    g.addColorStop(0.7, `rgba(22,19,17,${alpha * 0.12})`);
    g.addColorStop(1, "rgba(22,19,17,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };
  pool(0.5, 0.5, 0.46, 0.3, 0.2);
  for (const x of [-1, 1]) {
    pool(0.5 + x * 0.16, 0.5, 0.14, 0.18, 0.42);
    pool(0.5 + x * 0.158, 0.5, 0.08, 0.07, 0.7);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = FLOOR_Y;
  plane.name = "ContactShadow";
  return plane;
}

/** Flattens the parts into one mesh per material: the product is rigid, so eight draws replace thirty. */
function* mergeByMaterial(parts) {
  parts.updateMatrixWorld(true);
  const groups = new Map();
  parts.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone();
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    g.applyMatrix4(o.matrixWorld);
    if (o.matrixWorld.determinant() < 0) {
      // A mirrored part needs its triangles turned round again.
      const index = g.index;
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i);
        index.setX(i, index.getX(i + 2));
        index.setX(i + 2, a);
      }
    }
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material).push(g);
  });
  parts.traverse((o) => o.geometry?.dispose());
  const meshes = [];
  for (const [material, list] of groups) {
    yield;
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    list.forEach((g) => g.dispose());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }
  return meshes;
}

/** Points on the product that hotspots attach to, with the direction each one faces. */
export const ANCHORS = {
  cushion: { position: [-0.4, -0.5, 0.52], normal: [0.12, 0.1, 0.99] },
  microphone: { position: [0.713, -0.917, 0.45], normal: [0.1, -0.3, 0.95] }
};

/** Builds the product in small steps, so a caller can let the page respond in between. */
export function* headphoneSteps({ detail = "high" } = {}) {
  const q = DETAIL[detail] || DETAIL.high;
  const root = new THREE.Group();
  const mats = createMaterials(q);
  yield;
  const curve = bandCurve();

  // The collars sit where the padded crown meets the rigid arms.
  const tCollar = 0.262;
  const half = 0.0125;

  // Crown: slim outer shell over a thicker, softer inner pad.
  root.add(
    new THREE.Mesh(
      sweepBand(curve, tCollar, 1 - tCollar, { width: () => 0.186, height: () => 0.028, offset: () => 0.028, power: 3.4, segments: q.crown, cols: q.bandCols }),
      mats.leather
    ),
    new THREE.Mesh(
      sweepBand(curve, tCollar, 1 - tCollar, {
        width: () => 0.177,
        height: (k) => 0.036 + 0.026 * Math.sin(Math.PI * k) ** 0.6,
        offset: (k) => -0.018 - 0.024 * Math.sin(Math.PI * k) ** 0.6,
        power: 2.7,
        segments: q.crown, cols: q.bandCols
      }),
      mats.leather
    )
  );

  yield;
  const yokeGeo = yokeGeometry();
  for (const side of [1, -1]) {
    const at = (t) => (side > 0 ? t : 1 - t);
    const span = (a, b) => (side > 0 ? [a, b] : [1 - b, 1 - a]);
    const flip = (fn) => (k) => fn(side > 0 ? k : 1 - k);

    const [c0, c1] = span(tCollar - half, tCollar + half);
    root.add(
      new THREE.Mesh(
        sweepBand(curve, c0, c1, { width: () => 0.189, height: () => 0.0605, offset: () => 0.001, power: 3.6, segments: 6, cols: q.bandCols, bevel: 0.004 }),
        mats.collar
      )
    );
    const [a0, a1] = span(0.004, tCollar - half - 0.0012);
    root.add(
      new THREE.Mesh(
        sweepBand(curve, a0, a1, {
          width: flip((k) => 0.15 + 0.036 * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.5)),
          height: flip((k) => 0.05 + 0.0075 * k),
          power: 3.6,
          segments: q.arm,
          cols: q.bandCols
        }),
        mats.shell
      )
    );
    // Dark hinge recess on the inner face, just above the yoke neck.
    const hingeAt = curve.getPointAt(at(0.03));
    const recess = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.035, 4, 12), mats.dark);
    recess.position.set(hingeAt.x - side * 0.049, hingeAt.y, 0.04);
    recess.scale.x = 0.4;
    root.add(recess);

    yield;
    root.add(yield* buildCup(side, mats, yokeGeo, q));
    yield;
  }

  const product = new THREE.Group();
  product.name = "StudioWirelessHeadphones";
  product.add(...(yield* mergeByMaterial(root)));
  const shadow = contactShadow();
  if (shadow) product.add(shadow);
  return product;
}

/** Builds the product in one go. */
export function buildStudioHeadphones(options) {
  const steps = headphoneSteps(options);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

export function disposeObject(root) {
  const textures = new Set();
  const materials = new Set();
  root.traverse((obj) => {
    obj.geometry?.dispose();
    for (const m of [obj.material].flat().filter(Boolean)) {
      materials.add(m);
      for (const value of Object.values(m)) if (value?.isTexture) textures.add(value);
    }
  });
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}

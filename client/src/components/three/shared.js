import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Building blocks that every product model uses. */

/** Deterministic pseudo-random values, so every visit renders the same product. */
export function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Greyscale height map drawn from a per-pixel function that returns 0..1. */
export function heightTexture(size, fn, repeatX, repeatY) {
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

export function gridGeometry(rows, cols, vertex, flip = false) {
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

export function smoothProfile(points, count) {
  return new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)))
    .getSpacedPoints(count - 1)
    .map((p) => [p.x, p.y]);
}

/** Turns a [radius, height] profile around the vertical axis. `ridges` adds a fine grip pattern. */
export function lathe(profile, cols, ridges = 0) {
  return gridGeometry(profile.length, cols, (r, c) => {
    const a = (c / (cols - 1)) * Math.PI * 2;
    const [radius, y] = profile[r];
    const rad = radius * (1 - (ridges && c % 2 && c < cols - 1 ? ridges : 0));
    return [rad * Math.sin(a), y, rad * Math.cos(a)];
  });
}

/** Soft shadow on the table. Pools are [x, z, width, depth, strength] as parts of a 4 by 4 square. */
export function contactShadow(floor, pools) {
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
  for (const [x, y, rx, ry, alpha] of pools) pool(0.5 + x, 0.5 + y, rx, ry, alpha);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = floor;
  plane.name = "ContactShadow";
  return plane;
}

/** Flattens the parts into one mesh per material: the product is rigid, so eight draws replace thirty. */
export function* mergeByMaterial(parts) {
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

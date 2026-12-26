import * as THREE from "three";

/**
 * Generates a subtle procedural micro-grain bump texture for realistic leatherette cushions
 * and headband padding without downloading external texture files.
 */
function createLeatherBumpTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 8500; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.7 + rand() * 1.6;
    const v = Math.floor(108 + rand() * 42);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(20, 18, 16, 0.34)");
  grad.addColorStop(0.45, "rgba(20, 18, 16, 0.14)");
  grad.addColorStop(1, "rgba(20, 18, 16, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an original procedural PBR Three.js assembly representing Shopwise+'s
 * Studio Wireless Headphones (matching studio-wireless-headphones-{1,2}.webp):
 * seamless leather-wrapped arch, flush gunmetal slider collars, curved yokes,
 * chamfered oval anodized cups, copper accent rings, and grained ear cushions.
 */
export function buildStudioHeadphones() {
  const root = new THREE.Group();
  root.name = "StudioWirelessHeadphones";

  const leatherBump = createLeatherBumpTexture();

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x3b3733,
    metalness: 0.48,
    roughness: 0.38
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x5d5752,
    metalness: 0.86,
    roughness: 0.24
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc26846,
    metalness: 0.88,
    roughness: 0.22
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x39312d,
    metalness: 0.03,
    roughness: 0.76,
    bumpMap: leatherBump,
    bumpScale: 0.015
  });
  const innerScrimMat = new THREE.MeshStandardMaterial({
    color: 0x181614,
    metalness: 0.02,
    roughness: 0.96
  });
  const detailDarkMat = new THREE.MeshStandardMaterial({
    color: 0x151412,
    metalness: 0.22,
    roughness: 0.52
  });

  // 1. Seamless upper leather-wrapped headband arch spanning cleanly collar-to-collar
  const archPts = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40;
    const angle = Math.PI * (0.20 + t * 0.60);
    const x = Math.cos(angle) * 1.18;
    const y = Math.sin(angle) * 1.15 + 0.14;
    archPts.push(new THREE.Vector3(x, y, 0));
  }
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archGeo = new THREE.TubeGeometry(archCurve, 64, 0.118, 28, false);
  archGeo.scale(1, 0.92, 1.38);
  const archMesh = new THREE.Mesh(archGeo, leatherMat);
  root.add(archMesh);

  // Side extension arms, flush metallic collars, swivel hinges, yokes, and oval earcups
  [-1, 1].forEach((side) => {
    const sideGroup = new THREE.Group();

    const startAngle = side === 1 ? Math.PI * 0.20 : Math.PI * 0.80;
    const collarPos = new THREE.Vector3(
      Math.cos(startAngle) * 1.18,
      (Math.sin(startAngle) * 1.15 + 0.14) * 0.92,
      0
    );

    // Flush gunmetal collar ring neatly capping the leather headband seam
    const tangent = archCurve.getTangent(side === 1 ? 0 : 1);
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.118, 0.105, 32),
      collarMat
    );
    collar.position.copy(collarPos);
    collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent.clone().normalize());
    collar.scale.set(0.96, 1, 1.42);
    sideGroup.add(collar);

    // Smooth anodized outer arm curving cleanly from the collar into the swivel barrel
    const armCurve = new THREE.CatmullRomCurve3([
      collarPos.clone().add(new THREE.Vector3(side * 0.015, -0.02, 0)),
      new THREE.Vector3(side * 1.07, 0.48, 0),
      new THREE.Vector3(side * 1.12, 0.16, 0)
    ]);
    const armGeo = new THREE.TubeGeometry(armCurve, 28, 0.102, 24, false);
    armGeo.scale(0.96, 1, 1.32);
    const arm = new THREE.Mesh(armGeo, shellMat);
    sideGroup.add(arm);

    // Rounded swivel hinge barrel
    const hinge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.088, 0.21, 24),
      collarMat
    );
    hinge.position.set(side * 1.08, 0.16, 0);
    hinge.rotation.x = Math.PI / 2;
    sideGroup.add(hinge);

    // Sleek fork yoke arms cradling the front and back pivots flush into the earcup
    const yokeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.08, 0.16, 0),
      new THREE.Vector3(side * 1.03, -0.06, 0.28),
      new THREE.Vector3(side * 0.88, -0.36, 0.37)
    ]);
    const yokeFront = new THREE.Mesh(new THREE.TubeGeometry(yokeCurve, 24, 0.038, 14, false), shellMat);
    const yokeBack = yokeFront.clone();
    yokeBack.scale.z = -1;
    sideGroup.add(yokeFront, yokeBack);

    // Yoke pivot end-caps seated flush on the earcup shell
    [-1, 1].forEach((zDir) => {
      const endCap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 14), collarMat);
      endCap.position.set(side * 0.88, -0.36, zDir * 0.37);
      sideGroup.add(endCap);
    });

    // Earcup assembly angled gently inward like real studio headphones
    const cup = new THREE.Group();
    cup.position.set(side * 0.74, -0.44, 0);
    cup.rotation.z = side * -0.22;
    cup.rotation.y = side * -0.14;
    cup.scale.set(1, 1.24, 0.95);

    // Smooth chamfered outer shell constructed via LatheGeometry (zero harsh seam lines)
    const shellProfile = [
      new THREE.Vector2(0.0, 0.27),
      new THREE.Vector2(0.24, 0.265),
      new THREE.Vector2(0.39, 0.245),
      new THREE.Vector2(0.455, 0.205),
      new THREE.Vector2(0.495, 0.13),
      new THREE.Vector2(0.515, 0.02),
      new THREE.Vector2(0.515, -0.095),
      new THREE.Vector2(0.485, -0.125),
      new THREE.Vector2(0.0, -0.125)
    ];
    const shellGeo = new THREE.LatheGeometry(shellProfile, 64);
    shellGeo.rotateZ(side * -Math.PI / 2);
    const shell = new THREE.Mesh(shellGeo, shellMat);
    cup.add(shell);

    // Recessed copper/terracotta chamfered accent ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.506, 0.021, 18, 72),
      copperMat
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.x = side * -0.11;
    cup.add(ring);

    // Plush over-ear leatherette cushion seated flush against the copper ring
    const cushionGeo = new THREE.TorusGeometry(0.38, 0.148, 32, 72);
    const cushion = new THREE.Mesh(cushionGeo, leatherMat);
    cushion.rotation.y = Math.PI / 2;
    cushion.scale.set(1, 1, 1.12);
    cushion.position.x = side * -0.245;
    cup.add(cushion);

    // Acoustic inner mesh disc
    const scrim = new THREE.Mesh(new THREE.CircleGeometry(0.35, 48), innerScrimMat);
    scrim.rotation.y = side * -Math.PI / 2;
    scrim.position.x = side * -0.13;
    cup.add(scrim);

    // Subtle mic pinhole on lower front face
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10), detailDarkMat);
    mic.rotation.x = Math.PI / 2;
    mic.position.set(side * 0.14, -0.24, 0.41);
    cup.add(mic);

    // USB-C port & power button details on right cup bottom edge
    if (side === 1) {
      const usbPort = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.024, 0.088), detailDarkMat);
      usbPort.position.set(0.04, -0.495, 0.06);
      cup.add(usbPort);

      const powerDot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 12), collarMat);
      powerDot.position.set(0.04, -0.48, -0.13);
      cup.add(powerDot);
    }

    sideGroup.add(cup);
    root.add(sideGroup);
  });

  // Soft studio contact shadow plane beneath the earcups
  const shadowTex = createContactShadowTexture();
  if (shadowTex) {
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85
    });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.24;
    shadowPlane.name = "ContactShadow";
    root.add(shadowPlane);
  }

  root.rotation.set(0.06, -0.46, 0);
  return root;
}

export function disposeObject(root) {
  const textures = new Set();
  const materials = new Set();
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      list.forEach((m) => {
        materials.add(m);
        ["map", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "envMap"].forEach((k) => {
          if (m[k]) textures.add(m[k]);
        });
      });
    }
  });
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}

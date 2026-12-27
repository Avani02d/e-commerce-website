import * as THREE from "three";

/**
 * The shared photo set: soft boxes for reflections, one shadow-casting key light and a fill.
 * Every 3D view uses it, so the product looks the same on the homepage and the product page.
 */
function softboxScene() {
  const scene = new THREE.Scene();
  const disposables = [];
  const panel = (w, h, position, intensity, color = 0xffffff) => {
    const geometry = new THREE.PlaneGeometry(w, h);
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
    disposables.push(geometry, material);
  };
  const roomGeometry = new THREE.SphereGeometry(20, 32, 16);
  const roomMaterial = new THREE.MeshBasicMaterial({ color: 0x6a6967, side: THREE.BackSide });
  scene.add(new THREE.Mesh(roomGeometry, roomMaterial));
  disposables.push(roomGeometry, roomMaterial);

  panel(12, 8, [-2, 11, 3], 9, 0xfffcf8); // overhead key bank
  panel(5, 10, [-11, 3, 5], 7); // tall strip, camera left
  panel(3, 9, [11, 3, 1], 5.5, 0xf8faff); // slim strip, camera right
  panel(9, 4, [3, 4, -12], 1.8); // back edge light
  panel(26, 26, [0, -9, 0], 0.75, 0xf4f3f1); // table bounce
  return { scene, dispose: () => disposables.forEach((d) => d.dispose()) };
}

export function configureRenderer(renderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
}

const SOFTEN = 0.03;

/**
 * Turns the soft boxes into reflections without holding up the page. PMREMGenerator compiles its shaders on first use
 * and waits for them (over 100 ms). Here a first pass only notes what it would draw, those shaders
 * compile in parallel, and the second pass draws with programs that are ready.
 */
export async function bakeEnvironmentAsync(renderer) {
  const noted = new Map();
  let noting = true;
  const recorder = new Proxy(renderer, {
    get(target, key) {
      if (key === "render" && noting) {
        return (scene, camera) => scene.traverse((o) => {
          if (o.material && !noted.has(o.material)) noted.set(o.material, { mesh: new THREE.Mesh(o.geometry, o.material), camera, into: renderer.getRenderTarget() });
        });
      }
      const value = target[key];
      return typeof value === "function" ? value.bind(target) : value;
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    }
  });
  const pmrem = new THREE.PMREMGenerator(recorder);
  const boxes = softboxScene();
  try {
    const trial = pmrem.fromScene(boxes.scene, SOFTEN);
    noting = false;
    const before = renderer.getRenderTarget();
    const compiling = [...noted.values()].map(({ mesh, camera, into }) => {
      renderer.setRenderTarget(into); // output settings are part of the shader
      return renderer.compileAsync(mesh, camera);
    });
    renderer.setRenderTarget(before);
    trial.dispose(); // only now: selecting a disposed target would allocate it again
    await Promise.all(compiling);
    return pmrem.fromScene(boxes.scene, SOFTEN);
  } finally {
    boxes.dispose();
    pmrem.dispose();
  }
}

/** Adds the studio to a scene. `shadows` is off on low-powered devices. */
export function createStudio(scene, env, { renderer, shadows = true }) {
  scene.environment = env.texture;

  const key = new THREE.DirectionalLight(0xfffaf4, 1.5);
  key.position.set(-3.2, 6.2, 4.2);
  const fill = new THREE.DirectionalLight(0xeaf0f8, 0.3);
  fill.position.set(5, 2, 3);
  scene.add(key, key.target, fill);

  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 5;
    key.shadow.normalBias = 0.012;
    key.shadow.bias = -0.0004;
    Object.assign(key.shadow.camera, { left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: 2, far: 14 });
  }

  /** 0 = lights-up light theme, 1 = lowered lights for the dark theme. */
  function setMood(dark) {
    scene.environmentIntensity = THREE.MathUtils.lerp(0.95, 0.85, dark);
    key.intensity = THREE.MathUtils.lerp(1.5, 2.2, dark);
    fill.intensity = THREE.MathUtils.lerp(0.3, 0.55, dark);
  }
  setMood(0);

  return {
    key,
    fill,
    setMood,
    dispose() {
      scene.environment = null;
      key.dispose();
      fill.dispose();
    }
  };
}

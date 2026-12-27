import * as THREE from "three";
import { disposeObject, headphoneSteps } from "./buildHeadphones.js";
import { bakeEnvironmentAsync, configureRenderer, createStudio } from "./studio.js";

const STEP_MS = 10; // longest stretch of set-up work before the page gets a turn

/** Hands the main thread back, so clicks and scrolling are answered while the scene is being built. */
const pause = () => (window.scheduler?.yield ? window.scheduler.yield() : new Promise((done) => { setTimeout(done, 0); }));

/**
 * Sets up renderer, studio and product in short steps, with textures uploaded and shaders compiled.
 *
 * Everything created is registered in `cleanups` straight away, so leaving halfway releases it too.
 * Resolves to null when `stopped()` turns true on the way.
 */
export async function prepareProduct({ attach, camera, coarse, cleanups, stopped, onLost }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "default" });
  configureRenderer(renderer);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  attach(canvas);
  const onContextLost = (event) => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  cleanups.push(() => {
    canvas.removeEventListener("webglcontextlost", onContextLost);
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  });
  await pause();
  if (stopped()) return null;

  const env = await bakeEnvironmentAsync(renderer);
  cleanups.push(() => env.dispose());
  await pause();
  if (stopped()) return null;

  const scene = new THREE.Scene();
  const studio = createStudio(scene, env, { renderer, shadows: !coarse });
  cleanups.push(() => studio.dispose());

  const steps = headphoneSteps({ detail: coarse ? "low" : "high" });
  let step = { done: false };
  while (!step.done) {
    await pause();
    if (stopped()) return null;
    const until = performance.now() + STEP_MS;
    do step = steps.next(); while (!step.done && performance.now() < until);
  }
  const model = step.value;
  scene.add(model);
  cleanups.push(() => disposeObject(model));

  const textures = new Set();
  model.traverse((o) => {
    if (o.material) for (const value of Object.values(o.material)) if (value?.isTexture) textures.add(value);
  });
  for (const texture of textures) {
    await pause();
    if (stopped()) return null;
    renderer.initTexture(texture);
  }
  await pause();
  if (stopped()) return null;
  await renderer.compileAsync(scene, camera);
  return stopped() ? null : { renderer, scene, studio, model, canvas };
}

/**
 * Runs an async set-up that can be cancelled. `setUp(status, cleanups)` returns the controls, or null.
 * Disposing during set-up waits for the current step, because three.js is still using the renderer.
 */
export function cancellable(setUp) {
  const cleanups = [];
  const status = { disposed: false, lost: false };
  let busy = true;
  const release = () => { while (cleanups.length) cleanups.pop()(); };
  const ready = setUp(status, cleanups).finally(() => {
    busy = false;
    if (status.disposed) release();
  });
  return {
    /** The controls, or null when it was disposed or lost its WebGL context on the way. */
    ready: ready.then((controls) => (status.disposed || status.lost ? null : controls)),
    dispose() {
      status.disposed = true;
      if (!busy) release();
    }
  };
}

import * as THREE from "three";
import { disposeObject } from "./shared.js";
import { bakeEnvironmentAsync, configureRenderer, createStudio } from "./studio.js";

const STEP_MS = 10; // longest stretch of set-up work before the page gets a turn

/** Hands the main thread back, so clicks and scrolling are answered while the scene is being built. */
const pause = () => (window.scheduler?.yield ? window.scheduler.yield() : new Promise((done) => { setTimeout(done, 0); }));

/**
 * Sets up renderer, studio and product in short steps, with textures uploaded and shaders compiled.
 *
 * `source` is the product's own module, or a promise of it. Everything created is registered in `cleanups` straight away, so leaving halfway releases it too.
 * Resolves to null when `stopped()` turns true on the way.
 */
export async function prepareProduct({ source, attach, camera, coarse, cleanups, stopped, onLost }) {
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

  const { steps: build } = await source;
  if (stopped()) return null;
  const steps = build({ detail: coarse ? "low" : "high" });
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

/** Slowest frame that still feels smooth enough to follow a scroll: about 20 per second. */
export const SLOW_FRAME_MS = 50;
const GIVE_UP_MS = 400;

/** Timers are throttled in background tabs, so nothing can be timed there. */
const untilVisible = async (stopped) => {
  while (document.hidden && !stopped()) await new Promise((next) => { setTimeout(next, 200); });
};

/**
 * How long the graphics card needs for one frame, in ms, found without blocking the page.
 * The first frame is not timed, because it also uploads geometry and compiles the shadow shader.
 */
export async function timeFrame(renderer, draw, stopped) {
  const gl = renderer.getContext();
  const finished = async () => {
    const start = performance.now();
    draw();
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    let done = false;
    while (!done && !stopped() && performance.now() - start < GIVE_UP_MS) {
      await new Promise((next) => { setTimeout(next, 2); });
      const state = gl.clientWaitSync(fence, 0, 0);
      done = state === gl.ALREADY_SIGNALED || state === gl.CONDITION_SATISFIED;
    }
    gl.deleteSync(fence);
    return performance.now() - start;
  };
  for (;;) {
    let hidden = false;
    const note = () => { hidden = true; };
    await untilVisible(stopped);
    document.addEventListener("visibilitychange", note);
    await finished();
    const time = Math.min(await finished(), await finished());
    document.removeEventListener("visibilitychange", note);
    if (!hidden || stopped()) return time;
  }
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

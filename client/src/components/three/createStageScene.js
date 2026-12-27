import * as THREE from "three";
import * as headphones from "./buildHeadphones.js";
import { rememberSlowDevice } from "../../utils/device.js";
import { cancellable, prepareProduct, SLOW_FRAME_MS, timeFrame } from "./prepareProduct.js";

const FOV = 17; // long lens, like the catalog photographs
const MAX_PIXELS = 2_600_000; // drawing-buffer budget, so 4K screens do not melt the GPU
const PHOTO = { yaw: 0.84, pitch: 0.15, tx: 0, ty: 0.02, tz: 0 };
const PHOTO_DISTANCE = 12.37; // distance at which the model matches the photograph's size, per box height
const KEY_WARM = new THREE.Color(0xffd9b4);

/**
 * The homepage's only 3D scene. It draws `state` and nothing else: GSAP moves the numbers,
 * the scene renders a frame when they change and stays idle the rest of the time.
 *
 * state: yaw, pitch, dist, tx/ty/tz (point looked at, in product space),
 *        sx/sy (where that point sits on screen, as a fraction from the centre),
 *        warm, mood (0..1), intro (0 = photograph's pose, 1 = state's pose)
 *
 * `ready` resolves once the first frame is drawn, or to null when the scene was left on the way.
 * Before that, a few frames are timed behind the photograph: a slow device gets fewer pixels and no
 * moving shadow, and one that is still too slow is reported through `onLost` and keeps the photograph.
 */
export function createStageScene(options) {
  return cancellable((status, cleanups) => build(options, status, cleanups));
}

async function build({ host, photo, state, coarse, onLost }, status, cleanups) {
  const stopped = () => status.disposed || status.lost;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 60);
  const prepared = await prepareProduct({
    source: headphones,
    attach: (canvas) => host.appendChild(canvas),
    camera,
    coarse,
    cleanups,
    stopped,
    onLost: () => {
      status.lost = true;
      onLost();
    }
  });
  if (!prepared) return null;
  const { renderer, scene, studio, model } = prepared;
  const contact = model.getObjectByName("ContactShadow");
  const keyHome = studio.key.position.clone();
  const keyColor = studio.key.color.clone();

  const target = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const pointer = { x: 0, y: 0, goalX: 0, goalY: 0 };
  const size = { w: 1, h: 1, photoDist: 10, photoX: 0, photoY: 0 };
  let raf = 0;
  let dirty = false;
  let visible = true;
  let started = false;
  let quality = 1;
  let last = 0;

  function measure() {
    const w = Math.max(host.clientWidth, 1);
    const h = Math.max(host.clientHeight, 1);
    const cap = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2, Math.sqrt(MAX_PIXELS / (w * h)));
    renderer.setPixelRatio(Math.max(cap, 0.75) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const box = photo.getBoundingClientRect();
    const frame = host.getBoundingClientRect();
    Object.assign(size, {
      w,
      h,
      photoDist: (PHOTO_DISTANCE * h) / Math.max(box.height, 1),
      photoX: (box.left + box.width / 2 - frame.left) / w - 0.5,
      photoY: (box.top + box.height / 2 - frame.top) / h - 0.5
    });
    invalidate();
  }

  function draw() {
    const k = state.intro;
    const mix = (a, b) => a + (b - a) * k;
    const yaw = mix(PHOTO.yaw, state.yaw) + pointer.x * 0.13 * k;
    const pitch = mix(PHOTO.pitch, state.pitch) + pointer.y * 0.05 * k;
    const dist = mix(size.photoDist, state.dist);

    model.rotation.y = yaw;
    target.set(mix(PHOTO.tx, state.tx), mix(PHOTO.ty, state.ty), mix(PHOTO.tz, state.tz)).applyAxisAngle(up, yaw);
    camera.position.set(target.x, target.y + Math.sin(pitch) * dist, target.z + Math.cos(pitch) * dist);
    camera.lookAt(target);
    camera.setViewOffset(size.w, size.h, -mix(size.photoX, state.sx) * size.w, -mix(size.photoY, state.sy) * size.h, size.w, size.h);

    // Lights: the key sweeps in with the entrance, follows the cursor slightly, and warms for the last scene.
    studio.setMood(state.mood);
    studio.key.position.set(keyHome.x - (1 - k) * 5 + pointer.x * 0.7, keyHome.y - (1 - k) * 1.5, keyHome.z);
    studio.key.color.copy(keyColor).lerp(KEY_WARM, state.warm);
    scene.environmentRotation.y = (1 - k) * 0.9 + pointer.x * 0.12;
    if (contact) contact.material.opacity = (0.55 + 0.35 * k) * (1 - state.mood * 0.25);
    renderer.render(scene, camera);
  }

  function tick(now) {
    raf = 0;
    if (stopped() || !visible || document.hidden || !dirty) return;
    dirty = false;
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;
    const ease = 1 - Math.exp(-dt * 6);
    pointer.x += (pointer.goalX - pointer.x) * ease;
    pointer.y += (pointer.goalY - pointer.y) * ease;
    draw();
    if (Math.abs(pointer.goalX - pointer.x) + Math.abs(pointer.goalY - pointer.y) > 0.002) dirty = true;
    // Look once more next frame: GSAP may update after this callback, and waiting for it would halve the frame rate.
    raf = requestAnimationFrame(tick);
  }

  function invalidate() {
    dirty = true;
    if (started && !raf && !stopped() && visible) raf = requestAnimationFrame(tick);
  }

  const onPointer = (event) => {
    pointer.goalX = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.goalY = (event.clientY / window.innerHeight) * 2 - 1;
    invalidate();
  };
  const onLeave = () => {
    pointer.goalX = 0;
    pointer.goalY = 0;
    invalidate();
  };
  const stage = host.closest(".stage-view");
  if (!coarse) {
    stage.addEventListener("pointermove", onPointer, { passive: true });
    stage.addEventListener("pointerleave", onLeave, { passive: true });
  }
  document.addEventListener("visibilitychange", invalidate);
  const resize = new ResizeObserver(measure);
  resize.observe(host);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    invalidate();
  });
  seen.observe(host);
  cleanups.push(() => {
    cancelAnimationFrame(raf);
    resize.disconnect();
    seen.disconnect();
    document.removeEventListener("visibilitychange", invalidate);
    stage.removeEventListener("pointermove", onPointer);
    stage.removeEventListener("pointerleave", onLeave);
  });

  measure();
  let frame = await timeFrame(renderer, draw, stopped);
  if (!stopped() && frame > SLOW_FRAME_MS) {
    quality = 0.6;
    studio.key.castShadow = false;
    measure();
    frame = await timeFrame(renderer, draw, stopped);
  }
  if (stopped()) return null;
  if (frame > SLOW_FRAME_MS) {
    status.lost = true;
    rememberSlowDevice();
    onLost();
    return null;
  }
  measure();
  draw();
  started = true;
  return { invalidate };
}

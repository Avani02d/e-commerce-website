import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ANCHORS, buildStudioHeadphones, disposeObject } from "./buildHeadphones.js";
import { configureRenderer, createStudio } from "./studio.js";
import { useMotion } from "../../context/MotionContext.jsx";
import { useTheme } from "../../context/ThemeContext.jsx";
import { isCoarsePointer } from "../../utils/device.js";
import { IconChevronLeft, IconChevronRight } from "../common/Icons.jsx";
import SceneFallback from "./SceneFallback.jsx";

const HOME = { theta: 0.5, phi: 1.44, radius: 6.1, target: [0, -0.08, 0] };
const RADIUS = { min: 2.6, max: 8.2 };
const PHI = { min: Math.PI * 0.16, max: Math.PI * 0.62 };
const CLOSE_UPS = {
  cushion: { theta: 0.42, phi: 1.42, radius: 3.6, target: [-0.45, -0.52, 0.2] },
  microphone: { theta: 0.5, phi: 1.55, radius: 2.7, target: [0.7, -0.82, 0.38] }
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Three.js side of the viewer. Renders only while something moves. */
function createViewer({ box, reduced, dark, hotspots, onLost, onSpinEnd }) {
  const coarse = isCoarsePointer();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "default" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
  configureRenderer(renderer);
  const canvas = renderer.domElement;
  canvas.className = "viewer-canvas";
  canvas.setAttribute("aria-hidden", "true");
  box.prepend(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  const studio = createStudio(renderer, scene, { shadows: !coarse });
  const model = buildStudioHeadphones({ detail: coarse ? "low" : "high" });
  scene.add(model);
  const contact = model.getObjectByName("ContactShadow");

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {
    enableDamping: true,
    dampingFactor: 0.08,
    enablePan: false,
    minDistance: RADIUS.min,
    maxDistance: RADIUS.max,
    minPolarAngle: PHI.min,
    maxPolarAngle: PHI.max,
    autoRotateSpeed: 1.6
  });
  // A vertical swipe scrolls the page; sideways turns the product; two fingers zoom it.
  canvas.style.touchAction = "pan-y";

  let raf = 0;
  let visible = true;
  let disposed = false;
  let lost = false;
  let tween = null;
  let mood = dark ? 1 : 0;
  let moodGoal = mood;
  const sph = new THREE.Spherical();
  const offset = new THREE.Vector3();
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();

  function place({ theta, phi, radius, target }) {
    controls.target.set(...target);
    camera.position.setFromSphericalCoords(radius, phi, theta).add(controls.target);
  }
  function read() {
    sph.setFromVector3(offset.copy(camera.position).sub(controls.target));
    return { theta: sph.theta, phi: sph.phi, radius: sph.radius, target: controls.target.toArray() };
  }

  function placeHotspots() {
    const w = box.clientWidth;
    const h = box.clientHeight;
    for (const [name, el] of Object.entries(hotspots.current)) {
      if (!el) continue;
      const anchor = ANCHORS[name];
      point.set(...anchor.position);
      const facing = normal.set(...anchor.normal).normalize().dot(offset.copy(camera.position).sub(point).normalize());
      point.project(camera);
      el.style.transform = `translate(${((point.x + 1) / 2) * w}px, ${((1 - point.y) / 2) * h}px)`;
      el.dataset.facing = facing > 0.32 ? "yes" : "no";
    }
  }

  function tick(now) {
    raf = 0;
    if (disposed || lost || !visible || document.hidden) return;
    let moving = controls.autoRotate;
    if (tween) {
      const t = clamp((now - tween.start) / tween.duration, 0, 1);
      const k = easeInOut(t);
      const mix = (a, b) => a + (b - a) * k;
      place({
        theta: mix(tween.from.theta, tween.to.theta),
        phi: mix(tween.from.phi, tween.to.phi),
        radius: mix(tween.from.radius, tween.to.radius),
        target: tween.from.target.map((v, i) => mix(v, tween.to.target[i]))
      });
      if (t >= 1) tween = null;
      moving = true;
    }
    if (controls.update()) moving = true;
    if (Math.abs(moodGoal - mood) > 0.004) {
      mood += (moodGoal - mood) * 0.12;
      moving = true;
    }
    studio.setMood(mood);
    if (contact) contact.material.opacity = 0.88 - mood * 0.25;
    renderer.render(scene, camera);
    placeHotspots();
    if (moving) invalidate();
  }
  function invalidate() {
    if (!raf && !disposed && !lost && visible) raf = requestAnimationFrame(tick);
  }

  /** Eased camera move that takes the short way round and can be interrupted at any moment. */
  function moveTo(goal, duration = 700) {
    const from = read();
    const to = {
      theta: goal.theta ?? from.theta,
      phi: clamp(goal.phi ?? from.phi, PHI.min, PHI.max),
      radius: clamp(goal.radius ?? from.radius, RADIUS.min, RADIUS.max),
      target: goal.target ?? from.target
    };
    if (goal.absolute) to.theta = from.theta + Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
    if (reduced) {
      place(to);
      tween = null;
    } else tween = { from, to, duration, start: performance.now() };
    invalidate();
  }

  const onStart = () => {
    tween = null;
    onSpinEnd();
    invalidate();
  };
  controls.addEventListener("start", onStart);
  controls.addEventListener("change", invalidate);

  // Plain wheel belongs to the page. Ctrl + wheel (and trackpad pinch) or fullscreen zooms the product.
  const onWheel = (event) => {
    if (!event.ctrlKey && !event.metaKey && !document.fullscreenElement) event.stopPropagation();
  };
  box.addEventListener("wheel", onWheel, { capture: true, passive: true });

  const onContextLost = (event) => {
    event.preventDefault();
    lost = true;
    onLost();
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  document.addEventListener("visibilitychange", invalidate);
  const resize = new ResizeObserver(() => {
    const w = Math.max(box.clientWidth, 1);
    const h = Math.max(box.clientHeight, 1);
    camera.aspect = w / h;
    camera.fov = w < h ? 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(14)) * (h / w))) : 28;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    invalidate();
  });
  resize.observe(box);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    invalidate();
  });
  seen.observe(box);
  place(HOME);
  controls.update();

  return {
    moveTo,
    turn: (dTheta, dPhi = 0) => {
      const from = tween?.to || read();
      moveTo({ theta: from.theta + dTheta, phi: from.phi + dPhi, radius: from.radius, target: from.target }, 420);
    },
    zoom: (factor) => {
      const from = tween?.to || read();
      moveTo({ ...from, radius: from.radius * factor }, 320);
    },
    spin(on) {
      controls.autoRotate = on;
      invalidate();
    },
    setDark(on) {
      moodGoal = on ? 1 : 0;
      if (reduced) mood = moodGoal;
      invalidate();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      resize.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", invalidate);
      box.removeEventListener("wheel", onWheel, { capture: true });
      canvas.removeEventListener("webglcontextlost", onContextLost);
      controls.dispose();
      disposeObject(model);
      studio.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    }
  };
}

export default function ProductModelViewer({ fallbackSrc, productName, features = [] }) {
  const hostRef = useRef(null);
  const stageRef = useRef(null);
  const viewerRef = useRef(null);
  const hotspotRefs = useRef({});
  const { reduced } = useMotion();
  const { dark } = useTheme();
  const [spinning, setSpinning] = useState(!reduced);
  const [failed, setFailed] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [active, setActive] = useState("");
  const darkRef = useRef(dark);
  darkRef.current = dark;

  // Hotspots repeat what the catalog says about the product; nothing is claimed that is not listed there.
  const spots = [
    { id: "cushion", label: "Ear cushion", note: features.find((f) => /cushion/i.test(f)) },
    { id: "microphone", label: "Microphone", note: features.find((f) => /microphone/i.test(f)) }
  ].filter((spot) => spot.note);

  useEffect(() => {
    let viewer;
    try {
      viewer = createViewer({
        box: stageRef.current,
        reduced,
        dark: darkRef.current,
        hotspots: hotspotRefs,
        onLost: () => setFailed(true),
        onSpinEnd: () => setSpinning(false)
      });
    } catch {
      setFailed(true);
      return undefined;
    }
    viewerRef.current = viewer;
    return () => {
      viewerRef.current = null;
      viewer.dispose();
    };
  }, [reduced]);

  useEffect(() => viewerRef.current?.spin(spinning), [spinning, reduced]);
  useEffect(() => viewerRef.current?.setDark(dark), [dark]);
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === hostRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function act(change) {
    setSpinning(false);
    setActive("");
    viewerRef.current?.spin(false);
    change(viewerRef.current);
  }
  const reset = () => act((v) => v?.moveTo({ ...HOME, absolute: true }));

  function showSpot(id) {
    if (active === id) {
      reset();
      return;
    }
    act((v) => v?.moveTo({ ...CLOSE_UPS[id], absolute: true }, 800));
    setActive(id);
  }

  function onKeyDown(event) {
    if (event.target !== stageRef.current || event.ctrlKey || event.metaKey || event.altKey) return;
    const keys = {
      ArrowLeft: (v) => v?.turn(-0.4),
      ArrowRight: (v) => v?.turn(0.4),
      ArrowUp: (v) => v?.turn(0, -0.18),
      ArrowDown: (v) => v?.turn(0, 0.18),
      "+": (v) => v?.zoom(0.84),
      "=": (v) => v?.zoom(0.84),
      "-": (v) => v?.zoom(1.19),
      0: (v) => v?.moveTo({ ...HOME, absolute: true }),
      Home: (v) => v?.moveTo({ ...HOME, absolute: true })
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    act(keys[event.key]);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else hostRef.current?.requestFullscreen?.().catch(() => {});
  }

  if (failed) {
    return <SceneFallback src={fallbackSrc} alt={`${productName} studio view`} note="3D view is not available on this device, so here is the studio photo." />;
  }

  const note = spots.find((spot) => spot.id === active)?.note;
  return (
    <div ref={hostRef} className="model-viewer">
      <div
        ref={stageRef}
        className="model-viewer-stage"
        role="application"
        tabIndex={0}
        aria-label={`3D view of ${productName}`}
        aria-describedby="viewer-help"
        onKeyDown={onKeyDown}
      >
        {spots.map((spot) => (
          <button
            key={spot.id}
            ref={(el) => { hotspotRefs.current[spot.id] = el; }}
            type="button"
            className="hotspot"
            data-facing="no"
            aria-pressed={active === spot.id}
            aria-label={`${spot.label}: ${spot.note}`}
            onClick={() => showSpot(spot.id)}
          >
            <span aria-hidden="true" />
          </button>
        ))}
        <p className="viewer-note" role="status" data-on={note ? "yes" : "no"}>{note}</p>
      </div>
      <div className="model-viewer-bar">
        <p id="viewer-help" className="model-viewer-hint">
          <span className="hint-pointer">Drag to turn, or use the arrow keys.</span>
          <span className="hint-touch">Swipe sideways to turn, pinch to zoom.</span>
        </p>
        <div className="model-viewer-controls">
          <button type="button" className="square" onClick={() => act((v) => v?.turn(-0.6))} aria-label="Turn left"><IconChevronLeft size={16} /></button>
          <button type="button" className="square" onClick={() => act((v) => v?.turn(0.6))} aria-label="Turn right"><IconChevronRight size={16} /></button>
          <button type="button" className="square" onClick={() => act((v) => v?.zoom(0.84))} aria-label="Zoom in">+</button>
          <button type="button" className="square" onClick={() => act((v) => v?.zoom(1.19))} aria-label="Zoom out">−</button>
          <button type="button" onClick={() => setSpinning((on) => !on)}>{spinning ? "Pause" : "Spin"}</button>
          <button type="button" onClick={reset}>Reset</button>
          {document.fullscreenEnabled && (
            <button type="button" onClick={toggleFullscreen}>{fullscreen ? "Exit full screen" : "Full screen"}</button>
          )}
        </div>
      </div>
    </div>
  );
}

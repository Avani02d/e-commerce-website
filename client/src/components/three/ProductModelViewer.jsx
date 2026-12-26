import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildStudioHeadphones, disposeObject } from "./buildHeadphones.js";
import { useMotion } from "../../context/MotionContext.jsx";
import { useTheme } from "../../context/ThemeContext.jsx";
import SceneFallback from "./SceneFallback.jsx";

function canUseWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Reusable interactive 360-degree product viewer backed by a verified procedural
 * Three.js assembly with OrbitControls, zoom, reset, auto-rotate pause, fullscreen,
 * and automatic WebGL context-loss fallback to static studio photography.
 */
export default function ProductModelViewer({ fallbackSrc, productName }) {
  const hostRef = useRef(null);
  const canvasBoxRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const { reduced } = useMotion();
  const { dark } = useTheme();
  const [autoRotate, setAutoRotate] = useState(!reduced);
  const [status, setStatus] = useState("loading");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const autoRotateRef = useRef(autoRotate);
  const darkRef = useRef(dark);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) controlsRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    darkRef.current = dark;
  }, [dark]);

  useEffect(() => {
    if (!canUseWebGL()) {
      setStatus("fallback");
      return undefined;
    }
    const container = canvasBoxRef.current;
    if (!container) return undefined;

    let renderer;
    let pmrem;
    let envRT;
    let rafId = 0;
    let disposed = false;
    let contextLost = false;
    let inView = true;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setStatus("fallback");
      return undefined;
    }

    const isCoarse = window.matchMedia?.("(pointer: coarse)")?.matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarse ? 1.5 : 2));
    renderer.setSize(container.clientWidth || 520, container.clientHeight || 520);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = "viewer-canvas";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 520) / Math.max(container.clientHeight || 520, 1),
      0.1,
      50
    );
    camera.position.set(1.6, 0.7, 5.5);
    cameraRef.current = camera;

    pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    const hemi = new THREE.HemisphereLight(0xfffaf2, 0x3b3530, 0.85);
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.25);
    keyLight.position.set(4.5, 5.2, 5.5);
    const fillLight = new THREE.DirectionalLight(0xd9e1ec, 0.75);
    fillLight.position.set(-5.0, 2.0, 3.0);
    const rimLight = new THREE.DirectionalLight(0xe09670, 1.0);
    rimLight.position.set(-1.8, 3.2, -5.0);
    scene.add(hemi, keyLight, fillLight, rimLight);

    const model = buildStudioHeadphones();
    model.rotation.set(0, 0, 0);
    scene.add(model);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 8.2;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.2;
    controls.target.set(0, 0.1, 0);
    controls.update();
    controlsRef.current = controls;

    const onContextLost = (e) => {
      e.preventDefault();
      contextLost = true;
      setStatus("fallback");
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    const io = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView && !rafId && !disposed && !contextLost) {
        rafId = requestAnimationFrame(tick);
      }
    });
    io.observe(container);

    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);

    setStatus("ready");

    function tick() {
      rafId = 0;
      if (disposed || contextLost || !inView) return;
      const shadowMesh = model.getObjectByName("ContactShadow");
      if (shadowMesh?.material) {
        shadowMesh.material.opacity = darkRef.current ? 0.52 : 0.85;
      }
      rimLight.intensity = darkRef.current ? 1.35 : 0.9;
      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("fullscreenchange", onFsChange);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      controls.dispose();
      disposeObject(model);
      envRT?.dispose();
      pmrem?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  function resetView() {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(1.6, 0.7, 5.5);
    controlsRef.current.target.set(0, 0.1, 0);
    controlsRef.current.update();
  }

  function zoomBy(factor) {
    if (!cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const target = controlsRef.current.target;
    const offset = cam.position.clone().sub(target).multiplyScalar(factor);
    const len = offset.length();
    if (len < 3.2) offset.setLength(3.2);
    if (len > 8.2) offset.setLength(8.2);
    cam.position.copy(target).add(offset);
    controlsRef.current.update();
  }

  function toggleFullscreen() {
    if (!hostRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      hostRef.current.requestFullscreen?.().catch(() => {});
    }
  }

  if (status === "fallback") {
    return (
      <SceneFallback
        src={fallbackSrc}
        alt={`${productName} studio view`}
        note="3D view unavailable on this device — showing studio photo."
      />
    );
  }

  return (
    <div ref={hostRef} className="model-viewer" aria-label={`Interactive 3D view of ${productName}`}>
      <div ref={canvasBoxRef} className="model-viewer-stage" />
      {status === "loading" && <p className="model-viewer-loading">Preparing 3D view…</p>}
      <div className="model-viewer-bar">
        <span className="model-viewer-hint">Drag to rotate · Scroll or pinch to zoom</span>
        <div className="model-viewer-controls">
          <button type="button" onClick={() => zoomBy(0.84)} aria-label="Zoom in">+</button>
          <button type="button" onClick={() => zoomBy(1.18)} aria-label="Zoom out">−</button>
          <button type="button" onClick={() => setAutoRotate((v) => !v)} aria-pressed={autoRotate}>
            {autoRotate ? "Pause" : "Rotate"}
          </button>
          <button type="button" onClick={resetView}>Reset</button>
          <button type="button" onClick={toggleFullscreen}>
            {isFullscreen ? "Exit" : "Expand"}
          </button>
        </div>
      </div>
    </div>
  );
}

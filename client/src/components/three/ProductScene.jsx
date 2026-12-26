import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildStudioHeadphones, disposeObject } from "./buildHeadphones.js";
import { useMotion } from "../../context/MotionContext.jsx";
import { useTheme } from "../../context/ThemeContext.jsx";

function canUseWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Progressive, viewport-aware 3D showcase canvas for Studio Wireless Headphones.
 * Renders the static WebP photograph immediately as the LCP layer (`CLS = 0`),
 * then mounts WebGL only when near the viewport and after initial paint settles
 * (avoiding main-thread TBT during initial page load). Suspends rAF when offscreen,
 * tab is hidden, or reduced motion is requested.
 */
export default function ProductScene({
  fallbackSrc,
  alt,
  storyProgress = null,
  className = "",
  interactive = true,
  deferMs = 1500,
  eager = true,
  showFallbackImg = true
}) {
  const containerRef = useRef(null);
  const progressRef = useRef(storyProgress);
  const { reduced } = useMotion();
  const { dark } = useTheme();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [shouldMount, setShouldMount] = useState(false);
  const darkRef = useRef(dark);

  useEffect(() => {
    progressRef.current = storyProgress;
  }, [storyProgress]);

  useEffect(() => {
    darkRef.current = dark;
  }, [dark]);

  // Wait until BOTH: (a) container approaches viewport, AND (b) initial LCP/paint settles.
  useEffect(() => {
    if (reduced || !containerRef.current || !canUseWebGL()) {
      setShouldMount(false);
      return undefined;
    }
    const isCoarse = window.matchMedia?.("(pointer: coarse)")?.matches;
    const isNarrow = window.innerWidth < 768;
    // Keep constrained mobile hero lightweight (interactive 3D remains on Product Details "3D view" tab).
    if (isCoarse && isNarrow && storyProgress === null) {
      return undefined;
    }

    let cancelled = false;
    let timer = null;
    let nearView = false;

    const trigger = () => {
      if (cancelled || !nearView || timer) return;
      const run = () => {
        if (!cancelled) setShouldMount(true);
      };
      if (typeof window.requestIdleCallback === "function") {
        timer = window.setTimeout(() => {
          if (!cancelled) window.requestIdleCallback(run, { timeout: 1200 });
        }, deferMs);
      } else {
        timer = window.setTimeout(run, deferMs);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          nearView = true;
          trigger();
          io.disconnect();
        }
      },
      { rootMargin: "120px" }
    );
    io.observe(containerRef.current);

    // Also mount immediately on first pointer interaction over the hero frame.
    const onInteract = () => {
      nearView = true;
      if (timer) { clearTimeout(timer); timer = null; }
      if (!cancelled) setShouldMount(true);
    };
    const el = containerRef.current;
    el.addEventListener("pointerenter", onInteract, { once: true, passive: true });

    return () => {
      cancelled = true;
      io.disconnect();
      el.removeEventListener("pointerenter", onInteract);
      if (timer) clearTimeout(timer);
    };
  }, [reduced, deferMs, storyProgress]);

  useEffect(() => {
    if (!shouldMount || reduced || !containerRef.current) {
      setReady(false);
      return undefined;
    }

    const container = containerRef.current;
    const isCoarse = window.matchMedia?.("(pointer: coarse)")?.matches;
    let renderer;
    let pmrem;
    let envRT;
    let rafId = 0;
    let disposed = false;
    let inView = true;
    let pageVisible = !document.hidden;
    let contextLost = false;

    let targetRotX = 0.06;
    let targetRotY = -0.46;
    let currentRotX = 0.06;
    let currentRotY = -0.46;
    let startTime = performance.now();

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
    } catch {
      setFailed(true);
      return undefined;
    }

    const dprCap = isCoarse ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(container.clientWidth || 480, container.clientHeight || 480);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = "scene-webgl-canvas";
    renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 480) / Math.max(container.clientHeight || 480, 1),
      0.1,
      50
    );
    camera.position.set(0, 0.16, 5.95);

    pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    const hemi = new THREE.HemisphereLight(0xfffaf2, 0x3b3530, 0.85);
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
    keyLight.position.set(4.5, 5.2, 5.5);
    const fillLight = new THREE.DirectionalLight(0xd9e1ec, 0.72);
    fillLight.position.set(-5.0, 2.0, 3.0);
    const rimLight = new THREE.DirectionalLight(0xe09670, 0.95);
    rimLight.position.set(-1.8, 3.2, -5.0);
    scene.add(hemi, keyLight, fillLight, rimLight);

    const model = buildStudioHeadphones();
    scene.add(model);

    const shadowMesh = model.getObjectByName("ContactShadow");

    const onPointerMove = (e) => {
      if (!interactive || isCoarse || progressRef.current !== null) return;
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
      targetRotY = -0.46 + nx * 0.42;
      targetRotX = 0.06 + ny * 0.16;
    };
    const onPointerLeave = () => {
      if (progressRef.current !== null) return;
      targetRotY = -0.46;
      targetRotX = 0.06;
    };

    const onContextLost = (e) => {
      e.preventDefault();
      contextLost = true;
      setFailed(true);
      setReady(false);
    };

    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    if (interactive && !isCoarse) {
      container.addEventListener("pointermove", onPointerMove, { passive: true });
      container.addEventListener("pointerleave", onPointerLeave, { passive: true });
    }

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !renderer) return;
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        if (inView && pageVisible && !rafId && !disposed && !contextLost) {
          rafId = requestAnimationFrame(tick);
        }
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(container);

    const onVisibility = () => {
      pageVisible = !document.hidden;
      if (inView && pageVisible && !rafId && !disposed && !contextLost) {
        startTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    let firstFrame = true;
    function tick(now) {
      rafId = 0;
      if (disposed || contextLost || !inView || !pageVisible) return;

      const t = (now - startTime) * 0.001;
      const isDark = darkRef.current;

      keyLight.intensity = isDark ? 2.45 : 2.15;
      rimLight.intensity = isDark ? 1.35 : 0.85;
      if (shadowMesh?.material) {
        shadowMesh.material.opacity = isDark ? 0.55 : 0.88;
      }

      if (progressRef.current !== null) {
        const p = Math.max(0, Math.min(1, progressRef.current));
        targetRotY = -0.82 + p * 1.72;
        targetRotX = 0.18 - p * 0.22;
        camera.position.z = 6.25 + Math.sin(p * Math.PI) * -0.45;
        camera.position.y = 0.26 - p * 0.22;
      } else {
        camera.position.z = 5.95;
        camera.position.y = 0.16;
      }

      currentRotY += (targetRotY - currentRotY) * 0.075;
      currentRotX += (targetRotX - currentRotX) * 0.075;

      model.rotation.y = currentRotY + Math.sin(t * 0.45) * 0.045;
      model.rotation.x = currentRotX;
      model.position.y = Math.sin(t * 0.72) * 0.045;
      if (shadowMesh) {
        shadowMesh.position.y = -1.24 - model.position.y;
        const s = 1 - model.position.y * 0.4;
        shadowMesh.scale.set(s, s, 1);
      }

      renderer.render(scene, camera);
      if (firstFrame) {
        firstFrame = false;
        setReady(true);
      }
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      disposeObject(model);
      envRT?.dispose();
      pmrem?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [shouldMount, reduced, interactive]);

  return (
    <div
      ref={containerRef}
      className={`product-scene ${showFallbackImg ? "" : "is-overlay"} ${ready && !failed ? "is-3d-ready" : ""} ${className}`}
      role="img"
      aria-label={alt}
    >
      {showFallbackImg && (
        <img
          src={fallbackSrc}
          alt=""
          width="800"
          height="800"
          className="scene-static-layer"
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
          decoding="async"
        />
      )}
    </div>
  );
}

import { useEffect, useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { isCoarsePointer } from "../../utils/device.js";
import { createStageScene } from "./createStageScene.js";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Camera positions. The product stands still on the table; the view moves around it. */
const POSES = {
  hero: { yaw: 0.5, pitch: 0.1, dist: 9.9, tx: 0, ty: 0.02, tz: 0, sx: 0.2, sy: 0.01, warm: 0 },
  cushion: { yaw: 0.62, pitch: 0.12, dist: 5.4, tx: 0.42, ty: -0.5, tz: 0.1, sx: -0.24, sy: 0.02, warm: 0 },
  band: { yaw: 0.2, pitch: 0.4, dist: 7.2, tx: 0, ty: 0.8, tz: 0, sx: -0.22, sy: -0.08, warm: 0 },
  mic: { yaw: 0.6, pitch: 0.05, dist: 4.4, tx: -0.71, ty: -0.72, tz: 0.4, sx: 0.24, sy: 0.1, warm: 0.15 },
  buy: { yaw: 0.66, pitch: 0.13, dist: 10.4, tx: 0, ty: 0.02, tz: 0, sx: 0.2, sy: 0.01, warm: 1 }
};
/** Unpinned hero (tablets): the product stays inside its own column, where the photograph is. */
const NARROW = { ...POSES.hero, dist: 11.5 };

export default function StageScene({ stageRef, photoRef, story, dark, onReady, onLost }) {
  const hostRef = useRef(null);
  const sceneRef = useRef(null);
  const stateRef = useRef(null);
  if (!stateRef.current) stateRef.current = { ...POSES.hero, mood: dark ? 1 : 0, intro: 0 };
  const callbacks = useRef({});
  callbacks.current = { onReady, onLost };
  const redraw = () => sceneRef.current?.invalidate();

  useEffect(() => {
    let alive = true;
    let entrance;
    let scene;
    try {
      scene = createStageScene({
        host: hostRef.current,
        photo: photoRef.current,
        state: stateRef.current,
        coarse: isCoarsePointer(),
        onLost: () => callbacks.current.onLost()
      });
    } catch {
      callbacks.current.onLost();
      return undefined;
    }
    sceneRef.current = scene;
    scene
      .prepare()
      .then((ok) => {
        if (!alive || !ok) return;
        callbacks.current.onReady();
        const scrolledPast = window.scrollY > window.innerHeight * 0.15;
        // Entrance: the photograph dissolves into the model, which turns while the key light sweeps in.
        entrance = gsap.to(stateRef.current, {
          intro: 1,
          duration: scrolledPast ? 0 : 1.2,
          delay: scrolledPast ? 0 : 0.16,
          ease: "power2.inOut",
          onUpdate: redraw,
          onComplete: redraw
        });
      })
      .catch(() => alive && callbacks.current.onLost());
    return () => {
      alive = false;
      entrance?.kill();
      sceneRef.current = null;
      scene.dispose();
      stateRef.current.intro = 0;
    };
  }, [photoRef]);

  useEffect(() => {
    const tween = gsap.to(stateRef.current, { mood: dark ? 1 : 0, duration: 0.5, ease: "power2.out", onUpdate: redraw });
    return () => tween.kill();
  }, [dark]);

  useGSAP(
    () => {
      const state = stateRef.current;
      if (!story) {
        Object.assign(state, POSES.hero);
        const host = hostRef.current;
        const place = () => {
          const box = photoRef.current?.getBoundingClientRect();
          const frame = host.getBoundingClientRect();
          if (!box) return;
          Object.assign(state, NARROW, {
            dist: (NARROW.dist * frame.height) / Math.max(box.height, 1),
            sx: (box.left + box.width / 2 - frame.left) / frame.width - 0.5,
            sy: (box.top + box.height / 2 - frame.top) / frame.height - 0.5
          });
          redraw();
        };
        place();
        window.addEventListener("resize", place);
        return () => window.removeEventListener("resize", place);
      }

      Object.assign(state, POSES.hero);
      const panel = (name) => stageRef.current.querySelector(`[data-panel="${name}"]`);
      const tl = gsap.timeline({
        defaults: { ease: "power2.inOut" },
        onUpdate: redraw,
        scrollTrigger: {
          trigger: stageRef.current,
          start: () => `top ${document.querySelector(".topbar")?.offsetHeight || 0}px`,
          end: "bottom bottom",
          scrub: 0.5,
          invalidateOnRefresh: true
        }
      });
      const leave = (name, at) =>
        tl.to(panel(name), { opacity: 0, y: -28, duration: 0.07, ease: "power1.in" }, at).set(panel(name), { pointerEvents: "none" }, at + 0.04);
      const arrive = (name, at) =>
        tl.fromTo(panel(name), { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.09, ease: "power2.out" }, at).set(panel(name), { pointerEvents: "auto" }, at + 0.03);
      const move = (pose, at, duration) => tl.to(state, { ...POSES[pose], duration }, at);

      // Each line lands as the camera settles on the part it describes.
      leave("hero", 0.05);
      move("cushion", 0.05, 0.2);
      arrive("cushion", 0.17);
      leave("cushion", 0.32);
      move("band", 0.32, 0.17);
      arrive("band", 0.41);
      leave("band", 0.55);
      move("mic", 0.55, 0.2);
      arrive("mic", 0.66);
      leave("mic", 0.79);
      move("buy", 0.79, 0.15);
      arrive("buy", 0.87);
      tl.to({}, { duration: 0.04 }, 0.96);
      return undefined;
    },
    { dependencies: [story], scope: stageRef, revertOnUpdate: true }
  );

  return <div ref={hostRef} className="stage-canvas" />;
}

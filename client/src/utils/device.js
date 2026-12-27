/** Media-query helper that is safe where matchMedia is missing. */
const matches = (query) => typeof window !== "undefined" && Boolean(window.matchMedia?.(query)?.matches);

export const isCoarsePointer = () => matches("(pointer: coarse)");

/** Few cores, little memory or data saver on: keep the photograph instead of the 3D scene. */
export function isLowPower() {
  const nav = typeof navigator === "undefined" ? {} : navigator;
  return (nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory || 8) <= 2 || Boolean(nav.connection?.saveData);
}

const SLOW_KEY = "shopwise-3d-too-slow";

/** Called when this device drew the scene too slowly, so the next homepage visit does not try again. */
export function rememberSlowDevice() {
  try {
    sessionStorage.setItem(SLOW_KEY, "1");
  } catch {
    /* storage is blocked: the next visit simply measures again */
  }
}

function isKnownSlow() {
  try {
    return sessionStorage.getItem(SLOW_KEY) === "1";
  } catch {
    return false;
  }
}

/** 3D on the homepage: tablets and larger. Phones open the 3D view from the product page. */
export const canShowStage3d = () => matches("(min-width: 768px)") && !isLowPower() && !isKnownSlow();

/** The scroll story needs a mouse or trackpad and enough height to frame the product. */
export const STORY_QUERY = "(min-width: 1024px) and (min-height: 600px) and (hover: hover) and (pointer: fine)";

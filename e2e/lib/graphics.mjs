/**
 * The homepage times its 3D scene and keeps the photograph where graphics are slow. Test machines often
 * have no graphics card, so each test chooses the answer. Pass one of these to `addInitScript`.
 */
export function fastGraphics() {
  const P = window.WebGL2RenderingContext?.prototype;
  if (P) P.clientWaitSync = () => P.ALREADY_SIGNALED;
}

export function slowGraphics() {
  const P = window.WebGL2RenderingContext?.prototype;
  if (P) P.clientWaitSync = () => P.TIMEOUT_EXPIRED;
}

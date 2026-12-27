/**
 * Everything the viewer needs to know about each product with a 3D model. The geometry itself is
 * downloaded only when a model is opened. Notes at the hotspots come from the catalog, never from here.
 */
export const MODELS = {
  "studio-wireless-headphones": {
    load: () => import("./buildHeadphones.js"),
    home: { theta: 0.5, phi: 1.44, radius: 6.1, target: [0, -0.08, 0] },
    limits: { near: 2.6, far: 8.2, top: Math.PI * 0.16, bottom: Math.PI * 0.62 },
    spots: [
      { id: "cushion", label: "Ear cushion", match: /cushion/i, position: [-0.4, -0.5, 0.52], normal: [0.12, 0.1, 0.99], view: { theta: 0.42, phi: 1.42, radius: 3.6, target: [-0.45, -0.52, 0.2] } },
      { id: "microphone", label: "Microphone", match: /microphone/i, position: [0.713, -0.917, 0.45], normal: [0.1, -0.3, 0.95], view: { theta: 0.5, phi: 1.55, radius: 2.7, target: [0.7, -0.82, 0.38] } }
    ]
  },
  "ceramic-pour-over-mug": {
    load: () => import("./buildMug.js"),
    home: { theta: -0.12, phi: 1.36, radius: 6.2, target: [0.26, -0.03, 0] },
    limits: { near: 2.4, far: 7.6, top: Math.PI * 0.1, bottom: Math.PI * 0.53 },
    spots: [
      { id: "glaze", label: "Glaze", match: /glaze/i, position: [-0.42, 0.12, 0.74], normal: [-0.49, 0.03, 0.87], view: { theta: -0.35, phi: 1.42, radius: 2.7, target: [-0.3, -0.45, 0.4] } },
      { id: "handle", label: "Handle", match: /handle/i, position: [1.5, 0.12, 0.02], normal: [0.55, 0.2, 0.8], view: { theta: 0.55, phi: 1.3, radius: 3.4, target: [1, 0, 0] } }
    ]
  },
  "insulated-travel-tumbler": {
    load: () => import("./buildTumbler.js"),
    home: { theta: -0.1, phi: 1.12, radius: 6.5, target: [0, -0.02, 0] },
    limits: { near: 2, far: 8.4, top: Math.PI * 0.1, bottom: Math.PI * 0.53 },
    spots: [
      { id: "lid", label: "Lid", match: /\blid\b/i, position: [-0.2, 1.1, 0.02], normal: [0, 0.94, 0.34], view: { theta: -0.12, phi: 0.82, radius: 2.5, target: [0, 1, 0.08] } },
      { id: "base", label: "Base", match: /cup holder/i, position: [0, -0.86, 0.35], normal: [0, 0.05, 0.99], view: { theta: 0.25, phi: 1.38, radius: 3, target: [0, -0.72, 0] } }
    ],
    parts: [{ id: "lid", start: 0, whenOn: "Close lid", whenOff: "Open lid" }]
  },
  "minimal-desk-lamp": {
    load: () => import("./buildLamp.js"),
    home: { theta: -0.12, phi: 1.54, radius: 6.9, target: [0.05, -0.02, 0] },
    limits: { near: 2.8, far: 9, top: Math.PI * 0.16, bottom: Math.PI * 0.53 },
    spots: [
      { id: "light", label: "Light", match: /illumination|light/i, position: [-0.49, 0.44, 0.27], normal: [-0.1, 0, 0.99], view: { theta: -0.5, phi: 1.66, radius: 3.4, target: [-0.45, 0.45, 0] } },
      { id: "base", label: "Base", match: /footprint|base/i, position: [0.36, -1.12, 0.42], normal: [0, 0.25, 0.97], view: { theta: 0.15, phi: 1.2, radius: 3.4, target: [0.36, -1, 0] } }
    ],
    // Parts that move or switch on the real design: the joint and the lamp itself.
    parts: [
      { id: "light", start: 1, whenOn: "Light off", whenOff: "Light on" },
      { id: "tilt", start: 0, whenOn: "Lower shade", whenOff: "Raise shade" }
    ]
  }
};

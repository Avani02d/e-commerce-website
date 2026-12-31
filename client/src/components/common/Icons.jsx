const svgProps = (size = 18) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true
});

export const IconSearch = ({ size }) => (
  <svg {...svgProps(size)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
);

export const IconHeart = ({ size, filled = false }) => (
  <svg {...svgProps(size)} fill={filled ? "currentColor" : "none"}>
    <path d="M12 20.5s-7.5-4.6-9.5-9C1.1 8.4 3 5 6.4 5c2 0 3.5 1 4.6 2.5C12.1 6 13.6 5 15.6 5 19 5 20.9 8.4 19.5 11.5c-2 4.4-7.5 9-7.5 9Z" />
  </svg>
);

export const IconBag = ({ size }) => (
  <svg {...svgProps(size)}><path d="M6 7h12l1 13H5L6 7Z" /><path d="M9 7V5a3 3 0 0 1 6 0v2" /></svg>
);

export const IconSun = ({ size }) => (
  <svg {...svgProps(size)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>
);

export const IconMoon = ({ size }) => (
  <svg {...svgProps(size)}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>
);

export const IconMenu = ({ size }) => (
  <svg {...svgProps(size)}><path d="M4 7h16M4 12h16M4 17h16" /></svg>
);

export const IconClose = ({ size }) => (
  <svg {...svgProps(size)}><path d="M18 6 6 18M6 6l12 12" /></svg>
);

export const IconEye = ({ size }) => (
  <svg {...svgProps(size)}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
);

export const IconEyeOff = ({ size }) => (
  <svg {...svgProps(size)}><path d="M17.9 17.9A10.6 10.6 0 0 1 12 19c-6.5 0-10-7-10-7a18 18 0 0 1 5.1-5.9M9.9 4.2A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-2.1 3.1M1 1l22 22" /></svg>
);

export const IconSparkle = ({ size }) => (
  <svg {...svgProps(size)}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /></svg>
);

export const IconShield = ({ size }) => (
  <svg {...svgProps(size)}><path d="M12 3 4 6v6c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></svg>
);

export const IconTruck = ({ size }) => (
  <svg {...svgProps(size)}><rect x="2" y="6" width="13" height="10" rx="1" /><path d="M15 9h4l3 3v4h-7V9Z" /><circle cx="7" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></svg>
);

export const IconCompare = ({ size }) => (
  <svg {...svgProps(size)}><rect x="3" y="4" width="7" height="16" rx="1" /><rect x="14" y="4" width="7" height="16" rx="1" /></svg>
);

export const IconChevronLeft = ({ size }) => (
  <svg {...svgProps(size)}><path d="m15 18-6-6 6-6" /></svg>
);

export const IconChevronRight = ({ size }) => (
  <svg {...svgProps(size)}><path d="m9 18 6-6-6-6" /></svg>
);

export const IconArrowRight = ({ size }) => (
  <svg {...svgProps(size)}><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
);

export const IconTrash = ({ size }) => (
  <svg {...svgProps(size)}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
);

export const IconSliders = ({ size }) => (
  <svg {...svgProps(size)}><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
);

export const IconLock = ({ size }) => (
  <svg {...svgProps(size)}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
);

export const IconUser = ({ size }) => (
  <svg {...svgProps(size)}><circle cx="12" cy="8" r="4" /><path d="M4 20a8 8 0 0 1 16 0" /></svg>
);

export const IconChart = ({ size }) => (
  <svg {...svgProps(size)}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
);

export const IconPackage = ({ size }) => (
  <svg {...svgProps(size)}><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m12 12 8-4.5M12 12v9M12 12 4 7.5" /></svg>
);

export const IconTag = ({ size }) => (
  <svg {...svgProps(size)}><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.25" /></svg>
);

export const IconBell = ({ size }) => (
  <svg {...svgProps(size)}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" /><path d="M10 21a2 2 0 0 0 4 0" /></svg>
);

export const IconStar = ({ size, filled = false }) => (
  <svg {...svgProps(size)} fill={filled ? "currentColor" : "none"}><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" /></svg>
);

export const IconMessage = ({ size }) => (
  <svg {...svgProps(size)}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.8A8 8 0 1 1 21 12Z" /></svg>
);

export const IconGrid = ({ size }) => (
  <svg {...svgProps(size)}><rect x="3" y="3" width="8" height="10" rx="1" /><rect x="13" y="3" width="8" height="6" rx="1" /><rect x="3" y="15" width="8" height="6" rx="1" /><rect x="13" y="11" width="8" height="10" rx="1" /></svg>
);

export const IconLayers = ({ size }) => (
  <svg {...svgProps(size)}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12.5 9 5 9-5M3 17l9 5 9-5" /></svg>
);

export const IconClock = ({ size }) => (
  <svg {...svgProps(size)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></svg>
);

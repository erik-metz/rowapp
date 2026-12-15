/** Line icons of the start page (24 × 24, stroke = currentColor). */
const P = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const IconRower = () => (
  <svg {...P}><circle cx="9" cy="5" r="2" /><path d="M9 7l-2 6h5l3 4" /><path d="M7 13l-3 4" /><path d="M10 10h7" /><path d="M2 20h20" /></svg>
);
export const IconHeart = () => (
  <svg {...P}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /><path d="M5 12h3l2-3 2 5 2-2h3" /></svg>
);
export const IconClock = () => (
  <svg {...P}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2" /><path d="M10 2h4" /></svg>
);
export const IconFlag = () => (
  <svg {...P}><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></svg>
);
export const IconBolt = () => (
  <svg {...P}><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
);
export const IconCoach = () => (
  <svg {...P}><path d="M3 10v4h3l6 4V6L6 10z" /><path d="M16 9a4 4 0 0 1 0 6" /><path d="M19 6a8 8 0 0 1 0 12" /></svg>
);
export const IconTarget = () => (
  <svg {...P}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="0.5" /></svg>
);
export const IconScreen = () => (
  <svg {...P}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8" /><path d="M12 16v4" /></svg>
);
export const IconGauge = () => (
  <svg {...P}><path d="M4 17a8 8 0 1 1 16 0" /><path d="M12 17l4-5" /></svg>
);
export const IconList = () => (
  <svg {...P}><path d="M8 6h13" /><path d="M8 12h13" /><path d="M8 18h13" /><path d="M3 6h.01" /><path d="M3 12h.01" /><path d="M3 18h.01" /></svg>
);

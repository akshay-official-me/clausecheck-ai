import type { SVGProps } from "react";
const base = (p: SVGProps<SVGSVGElement>) => ({ width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false, ...p });
export const IconLock = (p: SVGProps<SVGSVGElement>) => (<svg {...base({ width: 14, height: 14, ...p })}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 118 0v3" /></svg>);
export const IconSun = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></svg>);
export const IconMoon = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" /></svg>);
export const IconGithub = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M9 19c-4 1.2-4-2-6-2.5M15 21v-3.2c0-1 .1-1.5-.5-2.3 2.8-.3 5.5-1.4 5.5-6a4.7 4.7 0 00-1.3-3.3 4.4 4.4 0 00-.1-3.3s-1-.3-3.4 1.3a11.6 11.6 0 00-6.2 0C6.6 2.8 5.6 3.1 5.6 3.1a4.4 4.4 0 00-.1 3.3A4.7 4.7 0 004.2 9.7c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2.3V21" /></svg>);

export const IconDownload = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>);
export const IconCopy = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 012-2h9" /></svg>);
export const IconCheck = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>);
export const IconPrint = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M7 9V4h10v5M7 17H5a1 1 0 01-1-1v-5a2 2 0 012-2h12a2 2 0 012 2v5a1 1 0 01-1 1h-2M7 14h10v6H7z" /></svg>);
/** Risk glyphs differ by shape as well as colour. */
export const RiskGlyph = ({ r }: { r: "high" | "medium" | "low" | "info" }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden focusable="false" fill="currentColor">
    {r === "high" && <path d="M6 1l5.2 9.5H.8z" />}
    {r === "medium" && <rect x="1.5" y="1.5" width="9" height="9" rx="1" transform="rotate(45 6 6)" />}
    {r === "low" && <circle cx="6" cy="6" r="4.6" />}
    {r === "info" && <rect x="1.5" y="5" width="9" height="2" rx="1" />}
  </svg>
);

/** Brand mark: a page with a risk bar in the margin and a sign-off tick. */
export const Logo = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false">
    <rect width="32" height="32" rx="7" fill="var(--primary)" />
    <rect x="8" y="6" width="16" height="20" rx="2" fill="var(--primary-foreground)" />
    <path d="M11 11h10M11 15h10M11 19h6" stroke="var(--primary)" strokeWidth="1.8" strokeLinecap="round" opacity=".5" />
    <rect x="8" y="14" width="3" height="5" fill="var(--risk-high)" />
    <path d="M19 21l2 2 4-5" stroke="var(--risk-low)" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

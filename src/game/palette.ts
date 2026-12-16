export interface Palette {
  bg: string;
  ink: string;
  paper: string;
  soft: string;
  blue: string;
  gold: string;
  rose: string;
}

/** Paper day: warm near-white page, charcoal ink, cornflower and pale gold. */
export const DAY: Palette = {
  bg: '#FAFAF7',
  ink: '#202020',
  paper: '#FAFAF7',
  soft: '#8B8B83',
  blue: '#6B91CB',
  gold: '#E6C875',
  rose: '#A96A6A',
};

/** Night: the same page held to a dark window; sprites become high-contrast white. */
export const NIGHT: Palette = {
  bg: '#101015',
  ink: '#F2F2EA',
  paper: '#101015',
  soft: '#8C8C98',
  blue: '#7FA3DC',
  gold: '#E6C875',
  rose: '#C98A8A',
};

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const to = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

export function lerpColor(a: string, b: string, t: number): string {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

export function mixPalette(a: Palette, b: Palette, t: number): Palette {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return {
    bg: lerpColor(a.bg, b.bg, t),
    ink: lerpColor(a.ink, b.ink, t),
    paper: lerpColor(a.paper, b.paper, t),
    soft: lerpColor(a.soft, b.soft, t),
    blue: lerpColor(a.blue, b.blue, t),
    gold: lerpColor(a.gold, b.gold, t),
    rose: lerpColor(a.rose, b.rose, t),
  };
}

/** Quantised palette key so we only rebake sprites when the colour actually moved. */
export function paletteKey(p: Palette): string {
  return [p.bg, p.ink, p.paper, p.soft, p.blue, p.gold, p.rose].join('|');
}

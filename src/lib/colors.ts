/**
 * Colour utilities — pure, dependency-free, importable by both the client and
 * the node scripts (seed / migration). Single source of truth for the project
 * palette and the subproject shade-ramp derivation.
 */

/** Wide preset palette (~18 hues across the spectrum + a neutral). */
export const PROJECT_PALETTE: string[] = [
  "#ef4444", // red
  "#f97316", // orange
  "#f59e0b", // amber
  "#eab308", // yellow
  "#84cc16", // lime
  "#22c55e", // green
  "#10b981", // emerald
  "#14b8a6", // teal
  "#06b6d4", // cyan
  "#0ea5e9", // sky
  "#3b82f6", // blue
  "#6366f1", // indigo
  "#8b5cf6", // violet
  "#a855f7", // purple
  "#d946ef", // fuchsia
  "#ec4899", // pink
  "#f43f5e", // rose
  "#64748b", // slate
];

/* ------------------------------------------------------------- conversions */

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  let c = hex.trim().replace(/^#/, "");
  if (c.length === 3) c = c.split("").map((ch) => ch + ch).join("");
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  const d = max - min;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h *= 60;
  }
  return { h, s, l };
}

export function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s = Math.min(1, Math.max(0, s));
  l = Math.min(1, Math.max(0, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const to = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** True for a valid #rgb / #rrggbb string. */
export function isHexColor(value: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

/**
 * A ramp of `count` shades derived from a base colour, ordered dark → light.
 * Hue is held; lightness is spread across a pleasant band and saturation eased
 * slightly toward the light end so the family reads as one colour.
 */
export function deriveShades(baseHex: string, count = 6): string[] {
  if (!isHexColor(baseHex)) baseHex = "#8b5cf6";
  const { h, s } = hexToHsl(baseHex);
  const lightMin = 0.34;
  const lightMax = 0.72;
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const l = lightMin + (lightMax - lightMin) * t;
    // Ease saturation down a touch as it gets lighter to avoid neon pastels.
    const sat = Math.max(0.35, Math.min(0.95, s * (1 - 0.18 * t)));
    out.push(hslToHex(h, sat, l));
  }
  return out; // dark → light
}

// Colours with a fixed meaning. Used by the lesson panel, the content check and the tests. No dependency on VS Code.

import { config } from "../subject/config.ts";

/** The zones of the subject, and "good" for what is done. The meaning is the same in every theme. */
export const COLOUR_NAMES: string[] = [...config.zones.map((z) => z.id), "good"];
export type ColourName = string;
export type Palette = Record<ColourName, string>;
export interface Theme { id: string; title: string; description: string; light: Palette; dark: Palette }
/** What the panel needs: the theme, and the colours that the student chose. */
export interface Look { theme: Theme; own: Partial<Palette> }

/** The setting of VS Code that holds the student's own colour. */
export const SETTINGS: Record<ColourName, string> = Object.fromEntries([...config.zones.map((z) => [z.id, `colors.${z.setting}`]), ["good", "colors.done"]]);

export type Rgb = [number, number, number];
export const isColour = (text: unknown): text is string => typeof text === "string" && /^#[0-9a-f]{6}$/i.test(text);

/** Reads #rgb, #rrggbb and rgb(), as VS Code themes use them. A transparent colour is laid over `under`. */
export function parseColour(text: string, under: Rgb = [255, 255, 255]): Rgb | undefined {
  const hex = /^#([0-9a-f]{3,8})$/i.exec(text.trim())?.[1];
  let parts: number[];
  if (hex) {
    const full = hex.length < 6 ? [...hex].map((c) => c + c).join("") : hex;
    parts = [0, 2, 4, 6].map((i) => parseInt(full.slice(i, i + 2), 16));
    parts[3] = full.length === 8 ? parts[3]! / 255 : 1;
  } else {
    const inner = /^rgba?\(([^)]+)\)$/.exec(text.trim())?.[1];
    if (!inner) return undefined;
    parts = inner.split(/[\s,/]+/).filter(Boolean).map(Number);
  }
  if (parts.slice(0, 3).some((n) => !Number.isFinite(n))) return undefined;
  return mix(parts.slice(0, 3) as Rgb, parts[3] ?? 1, under);
}

export const mix = (top: Rgb, share: number, under: Rgb) => top.map((c, i) => Math.round(c * share + under[i]! * (1 - share))) as Rgb;
export const toHex = (c: Rgb) => `#${c.map((n) => n.toString(16).padStart(2, "0")).join("")}`;

function luminance(colour: Rgb): number {
  const [r, g, b] = colour.map((n) => n / 255).map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Contrast as WCAG defines it: from 1 to 21. */
export function contrast(a: Rgb, b: Rgb): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

/** The lowest contrast on every ground, also on a light tint of the colour itself. */
export const lowest = (colour: Rgb, grounds: Rgb[], tint: number) =>
  Math.min(...grounds.flatMap((g) => [contrast(colour, g), contrast(colour, mix(colour, tint, g))]));

/** Keeps the colour when it is readable. Otherwise makes it lighter or darker in small steps until it is. */
export function readable(colour: Rgb, grounds: Rgb[], tint: number, target: number): Rgb {
  if (lowest(colour, grounds, tint) >= target) return colour;
  const white: Rgb = [255, 255, 255], black: Rgb = [0, 0, 0];
  const end = contrast(white, grounds[0]!) > contrast(black, grounds[0]!) ? white : black;
  for (let share = 0.04; share < 1; share += 0.04) {
    const next = mix(end, share, colour);
    if (lowest(next, grounds, tint) >= target) return next;
  }
  return end;
}

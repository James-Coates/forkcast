/**
 * Forkcast look-and-feel. Tweak colours, radii, type and motion here.
 * CSS variables are injected from `tokenCss` in the root layout.
 * Framer Motion should import `motion` from this file, not invent its own springs.
 *
 * Contrast (cream background, white or ink text):
 * - ink on cream, and white on tomato / avocado, are intended to clear WCAG AA for body text.
 * - butternut is an accent behind ink, not behind white text.
 */

export const tokens = {
  color: {
    cream: "#FFF6EA",
    creamDeep: "#F3E2C8",
    card: "#FFFCF7",
    ink: "#2A1810",
    muted: "#5C4336",
    line: "rgba(42, 24, 16, 0.12)",
    lineStrong: "rgba(42, 24, 16, 0.28)",
    tomato: "#C43228",
    tomatoDeep: "#9A261E",
    tomatoSoft: "#F8D2C8",
    avocado: "#176B34",
    avocadoDeep: "#0F4E26",
    avocadoSoft: "#E3F5E6",
    butternut: "#E07A12",
    butternutDeep: "#B8610A",
    butternutSoft: "#FFE6C2",
    white: "#FFFCF7",
  },
  radius: {
    sticker: "32px",
    card: "28px",
    control: "18px",
    pill: "999px",
  },
  type: {
    display: "3rem",
    title: "1.7rem",
    body: "1.05rem",
    small: "0.95rem",
    eyebrow: "0.78rem",
  },
  shadow: {
    sticker: "0 1px 0 rgba(255,255,255,0.8) inset, 5px 8px 0 rgba(42, 24, 16, 0.06), 0 18px 40px rgba(90, 40, 16, 0.12)",
    soft: "0 16px 36px rgba(90, 40, 16, 0.12)",
    press: "2px 3px 0 rgba(42, 24, 16, 0.08)",
  },
  space: {
    nav: "92px",
  },
} as const;

/** Springs for swipe, snap-back and little pops. Lower damping = bouncier. */
export const motion = {
  settle: { type: "spring" as const, stiffness: 520, damping: 14, mass: 0.72 },
  fling: { type: "spring" as const, stiffness: 460, damping: 22, mass: 0.62 },
  pop: { type: "spring" as const, stiffness: 540, damping: 13, mass: 0.55 },
  drag: { elastic: 0.98, bounceStiffness: 420, bounceDamping: 12 },
} as const;

export const cardFills = [
  { from: "#E2533E", to: "#C43228", ink: "#FFF6EA" },
  { from: "#F0A24A", to: "#E07A12", ink: "#2A1810" },
  { from: "#3D9A56", to: "#176B34", ink: "#FFF6EA" },
  { from: "#F27A4A", to: "#C4472A", ink: "#FFF6EA" },
] as const;

export const confettiColors = [
  tokens.color.tomato,
  tokens.color.avocado,
  tokens.color.butternut,
  tokens.color.butternutSoft,
  tokens.color.tomatoSoft,
] as const;

function vars(entries: Record<string, string>) {
  return Object.entries(entries)
    .map(([name, value]) => `  --${name}: ${value};`)
    .join("\n");
}

export const tokenCss = `:root {
${vars({
  cream: tokens.color.cream,
  "cream-deep": tokens.color.creamDeep,
  card: tokens.color.card,
  ink: tokens.color.ink,
  muted: tokens.color.muted,
  line: tokens.color.line,
  "line-strong": tokens.color.lineStrong,
  tomato: tokens.color.tomato,
  "tomato-deep": tokens.color.tomatoDeep,
  "tomato-soft": tokens.color.tomatoSoft,
  avocado: tokens.color.avocado,
  "avocado-deep": tokens.color.avocadoDeep,
  "avocado-soft": tokens.color.avocadoSoft,
  butternut: tokens.color.butternut,
  "butternut-deep": tokens.color.butternutDeep,
  "butternut-soft": tokens.color.butternutSoft,
  white: tokens.color.white,
  "radius-sticker": tokens.radius.sticker,
  "radius-card": tokens.radius.card,
  "radius-control": tokens.radius.control,
  "radius-pill": tokens.radius.pill,
  "text-display": tokens.type.display,
  "text-title": tokens.type.title,
  "text-body": tokens.type.body,
  "text-small": tokens.type.small,
  "text-eyebrow": tokens.type.eyebrow,
  "shadow-sticker": tokens.shadow.sticker,
  "shadow-soft": tokens.shadow.soft,
  "shadow-press": tokens.shadow.press,
  "nav-h": tokens.space.nav,
  "ease-spring": "cubic-bezier(0.2, 1.4, 0.4, 1)",
})}
}`;

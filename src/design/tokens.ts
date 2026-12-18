/**
 * Forkcast look. Light only.
 * Switzer, warm off-white, near-black, sage, and coral for the occasional emphasis.
 * CSS variables are injected from `tokenCss` in the root layout.
 */

export const tokens = {
  color: {
    cream: "#FAF9F6",
    creamDeep: "#F0EEE8",
    card: "#FFFFFF",
    ink: "#232220",
    muted: "#68635D",
    line: "#EAE7E1",
    lineStrong: "#DFDBD3",
    tomato: "#F46B50",
    tomatoDeep: "#E25A40",
    tomatoSoft: "#FDE4DE",
    avocado: "#335521",
    avocadoDeep: "#2A461B",
    avocadoSoft: "#DCE8D5",
    butternut: "#F46B50",
    butternutDeep: "#AE3D23",
    butternutSoft: "#F6E7D8",
    white: "#FFFFFF",
  },
  radius: {
    sticker: "28px",
    card: "16px",
    control: "15px",
    pill: "999px",
  },
  type: {
    display: "clamp(28px, 3vw, 34px)",
    title: "20px",
    body: "16px",
    small: "14px",
    eyebrow: "13px",
  },
  shadow: {
    sticker: "none",
    soft: "none",
    press: "none",
  },
  space: {
    nav: "28px",
  },
} as const;

export const motion = {
  settle: { type: "spring" as const, stiffness: 520, damping: 14, mass: 0.72 },
  fling: { type: "spring" as const, stiffness: 460, damping: 22, mass: 0.62 },
  pop: { type: "spring" as const, stiffness: 540, damping: 13, mass: 0.55 },
  drag: { elastic: 0.98, bounceStiffness: 420, bounceDamping: 12 },
} as const;

export const cardFills = [
  { from: "#F46B50", to: "#E25A40", ink: "#30140C" },
  { from: "#F6E7D8", to: "#E7C9A8", ink: "#232220" },
  { from: "#DCE8D5", to: "#C5D8BA", ink: "#232220" },
  { from: "#FDE4DE", to: "#F46B50", ink: "#30140C" },
] as const;

export const confettiColors = [
  tokens.color.tomato,
  tokens.color.avocado,
  tokens.color.avocadoSoft,
  tokens.color.butternutSoft,
  tokens.color.ink,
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

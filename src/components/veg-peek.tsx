/** A small vegetable peeking in. One per hidden-veg card, not a cartoon cast. */
export function VegPeek({ seed, className = "" }: { seed: string; className?: string }) {
  const kind = Math.abs([...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0)) % 3;
  return (
    <span className={`veg-peek ${className}`} aria-hidden>
      {kind === 0 ? <Carrot /> : kind === 1 ? <Broccoli /> : <Pea />}
    </span>
  );
}

function Carrot() {
  return (
    <svg width="58" height="58" viewBox="0 0 58 58" fill="none">
      <path d="M30 16c2-6 8-9 10-8-2 4-1 8 1 10 3-1 7 0 8 3-4 1-7 0-9 2 4 3 5 8 3 11-3-2-5-2-7 0-1 6-6 14-12 16-7 2-12-4-11-10 1-8 8-16 17-24Z" fill="#E07A12" />
      <path d="M29 18c2 6 3 12 2 20" stroke="#B8610A" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M24 14c2-6 6-8 8-7-1 4 0 7 2 8" stroke="#176B34" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M33 12c3-5 8-6 10-4-3 2-4 5-3 8" stroke="#176B34" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function Broccoli() {
  return (
    <svg width="58" height="58" viewBox="0 0 58 58" fill="none">
      <path d="M29 30v16" stroke="#1B7A38" strokeWidth="4" strokeLinecap="round" />
      <circle cx="22" cy="24" r="8" fill="#176B34" />
      <circle cx="34" cy="20" r="9" fill="#1F8A42" />
      <circle cx="36" cy="31" r="7" fill="#145C30" />
      <circle cx="25" cy="32" r="6" fill="#2E9A4A" />
    </svg>
  );
}

function Pea() {
  return (
    <svg width="58" height="58" viewBox="0 0 58 58" fill="none">
      <path d="M12 34c8 10 26 12 36-2 2-14-8-20-18-16" stroke="#176B34" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="24" cy="32" r="5" fill="#3D9A56" />
      <circle cx="33" cy="30" r="4.5" fill="#176B34" />
      <circle cx="40" cy="27" r="3.5" fill="#3D9A56" />
    </svg>
  );
}

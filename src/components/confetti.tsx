"use client";

import { useEffect, useState } from "react";
import { confettiColors } from "@/design/tokens";

type Piece = {
  id: string;
  x: number;
  delay: number;
  drift: number;
  rot: number;
  size: number;
  color: string;
  round: boolean;
};

/** A short burst. Pass a new `signal` each time something is worth a small celebration. */
export function Confetti({ signal }: { signal: number }) {
  const [pieces, setPieces] = useState<Piece[]>([]);

  useEffect(() => {
    if (!signal) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const next = Array.from({ length: 34 }, (_, index) => ({
      id: `${signal}-${index}`,
      x: 8 + Math.random() * 84,
      delay: Math.random() * 0.12,
      drift: (Math.random() - 0.5) * 140,
      rot: Math.random() * 280,
      size: 7 + Math.random() * 7,
      color: confettiColors[index % confettiColors.length],
      round: index % 3 === 0,
    }));
    setPieces(next);
    const timer = window.setTimeout(() => setPieces([]), 1500);
    return () => window.clearTimeout(timer);
  }, [signal]);

  if (!pieces.length) return null;
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((piece) => (
        <span
          key={piece.id}
          style={{
            left: `${piece.x}%`,
            width: piece.size,
            height: piece.round ? piece.size : piece.size * 0.55,
            background: piece.color,
            borderRadius: piece.round ? 999 : 3,
            animationDelay: `${piece.delay}s`,
            ["--drift" as string]: `${piece.drift}px`,
            ["--rot" as string]: `${piece.rot}deg`,
          }}
        />
      ))}
    </div>
  );
}

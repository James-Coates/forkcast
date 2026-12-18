"use client";

import Image from "next/image";
import { useState } from "react";

export function MealPhoto({
  title,
  imageUrl,
  priority = false,
  className = "",
  showFallbackTitle = true,
}: {
  title: string;
  imageUrl?: string | null;
  priority?: boolean;
  className?: string;
  showFallbackTitle?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const show = Boolean(imageUrl) && !failed;
  return (
    <div className={`meal-photo ${className}`}>
      {show && imageUrl ? (
        <Image
          src={imageUrl}
          alt={title}
          fill
          sizes="(max-width: 720px) 100vw, 480px"
          priority={priority}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="meal-fallback">
          {showFallbackTitle ? <strong>{title}</strong> : null}
        </div>
      )}
    </div>
  );
}

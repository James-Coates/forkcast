"use client";

import { regenerateImageAction } from "@/app/actions";
import { tap, toast } from "@/components/toast";

export function PhotoRefresh({ recipeId }: { recipeId: string }) {
  return (
    <button
      className="button quiet"
      type="button"
      onClick={() => {
        tap();
        toast("A new photo is on its way.");
        void regenerateImageAction(recipeId)
          .then((result) => {
            if (!result.pending) toast("No camera today. The warm plate stays.");
          })
          .catch(() => toast("The photo wandered off. Try again."));
      }}
    >
      New photo
    </button>
  );
}

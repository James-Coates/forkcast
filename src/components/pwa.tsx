"use client";

import { useEffect, useState } from "react";
import { InstallCapture } from "@/components/install-app";

export function Pwa() {
  const [updateReady, setUpdateReady] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    function onMessage(event: MessageEvent) {
      if (event.data?.type === "forkcast-update") setUpdateReady(true);
    }
    navigator.serviceWorker.addEventListener("message", onMessage);
    void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => undefined);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  return (
    <>
      <InstallCapture />
      {updateReady ? (
        <div className="update-banner" role="status">
          <p>A fresher Forkcast just landed.</p>
          <button className="button primary" type="button" onClick={() => window.location.reload()}>
            Refresh
          </button>
        </div>
      ) : null}
    </>
  );
}

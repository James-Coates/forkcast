"use client";

import { useEffect, useState } from "react";

const EVENT = "forkcast-toast";

export function toast(message: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));
}

export function tap() {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(12);
}

export function ToastHost() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    let timer = 0;
    function onToast(event: Event) {
      const detail = (event as CustomEvent<string>).detail;
      setMessage(detail);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setMessage((current) => (current === detail ? null : current)), 2600);
    }
    window.addEventListener(EVENT, onToast);
    return () => {
      window.removeEventListener(EVENT, onToast);
      window.clearTimeout(timer);
    };
  }, []);
  if (!message) return null;
  return (
    <p className="toast" role="status">
      {message}
    </p>
  );
}

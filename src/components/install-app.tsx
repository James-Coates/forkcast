"use client";

import { Share } from "lucide-react";
import { useEffect, useState } from "react";

const DISMISS_KEY = "forkcast-install-dismissed-until";
const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;
const CHANGE = "forkcast-installable";

type InstallChoice = { outcome: "accepted" | "dismissed" };
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
};

let deferred: BeforeInstallPromptEvent | null = null;
let installedFlag = false;

function publish() {
  window.dispatchEvent(new Event(CHANGE));
}

export function InstallCapture() {
  useEffect(() => {
    function onPrompt(event: Event) {
      event.preventDefault();
      deferred = event as BeforeInstallPromptEvent;
      publish();
    }
    function onInstalled() {
      installedFlag = true;
      deferred = null;
      publish();
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

function runningStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

function iosBrowser() {
  const ua = navigator.userAgent;
  const iphone = /iphone|ipad|ipod/i.test(ua);
  const ipad = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return iphone || ipad;
}

function dismissedForNow() {
  return Number(localStorage.getItem(DISMISS_KEY) || 0) > Date.now();
}

function useInstallState() {
  const [standalone, setStandalone] = useState(true);
  const [ios, setIos] = useState(false);
  const [ready, setReady] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    function read() {
      setStandalone(runningStandalone());
      setIos(iosBrowser());
      setInstalled(installedFlag);
      setReady(Boolean(deferred));
      setDismissed(dismissedForNow());
    }
    read();
    window.addEventListener(CHANGE, read);
    const media = window.matchMedia("(display-mode: standalone)");
    media.addEventListener("change", read);
    return () => {
      window.removeEventListener(CHANGE, read);
      media.removeEventListener("change", read);
    };
  }, []);

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    deferred = null;
    if (choice.outcome === "accepted") installedFlag = true;
    publish();
  }

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now() + TWO_WEEKS));
    setDismissed(true);
  }

  const onHomeScreen = standalone || installed;
  return { onHomeScreen, ios, ready, dismissed, install, dismiss };
}

export function InstallPrompt() {
  const { onHomeScreen, ios, ready, dismissed, install, dismiss } = useInstallState();
  if (onHomeScreen || dismissed) return null;
  if (!ready && !ios) return null;
  return (
    <section className="card install-card">
      <img src="/icons/icon-192.png" alt="" width={56} height={56} />
      <div className="stack">
        <div>
          <p className="eyebrow">Home screen</p>
          <h2>{ready ? "Dinner, one tap away." : "Keep Forkcast in your pocket."}</h2>
          {ready ? (
            <p className="muted">Put it on your home screen. The list is right there, even in the aisle.</p>
          ) : (
            <p className="muted">
              <Share size={16} aria-hidden /> Tap Share, then Add to Home Screen.
            </p>
          )}
        </div>
        <div className="add-row">
          {ready ? (
            <button className="button primary" type="button" onClick={() => void install()}>
              Install
            </button>
          ) : null}
          <button className="button quiet" type="button" onClick={dismiss}>
            Not now
          </button>
        </div>
      </div>
    </section>
  );
}

export function InstallSettings() {
  const { onHomeScreen, ios, ready, install } = useInstallState();
  return (
    <section className="card stack">
      <span className="section-label">Install app</span>
      {onHomeScreen ? (
        <p>Forkcast is already on your home screen. Good.</p>
      ) : ready ? (
        <>
          <p>One tap, and the week lives next to your messages.</p>
          <button className="button primary" type="button" onClick={() => void install()}>
            Install app
          </button>
        </>
      ) : ios ? (
        <p>
          <Share size={16} aria-hidden /> Tap Share, then Add to Home Screen.
        </p>
      ) : (
        <p>Open the browser menu and choose Install app. On iPhone it’s Share, then Add to Home Screen.</p>
      )}
    </section>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Share, X } from "lucide-react";
import {
  getNativeBridge,
  isAndroidClientUserAgent,
} from "@/lib/wellbeing/nativeBridge";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

/**
 * Registers the PWA service worker globally once mounted.
 */
export function PwaRegistrar() {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      window.isSecureContext
    ) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {
          // Non-fatal if browser restricts SW (e.g., private browsing)
        });
    }
  }, []);

  return null;
}

export interface Install {
  installed: boolean;
  /** The browser can install it itself, with one press. */
  canPrompt: boolean;
  prompt: () => Promise<boolean>;
}

/** Listens from the moment the page opens, because the browser offers only once. */
export function useInstall(): Install {
  const [offer, setOffer] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const nav = window.navigator as Navigator & { standalone?: boolean };
    setInstalled(
      Boolean(getNativeBridge()) ||
        window.matchMedia("(display-mode: standalone)").matches ||
        nav.standalone === true
    );

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setOffer(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setOffer(null);
      setInstalled(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  /** False when the browser could not ask, so the steps should be shown instead. */
  const prompt = async () => {
    if (!offer) return false;
    try {
      await offer.prompt();
      await offer.userChoice;
      return true;
    } catch {
      return false;
    } finally {
      setOffer(null);
    }
  };

  return { installed, canPrompt: offer !== null, prompt };
}

/** How to install by hand. Drawn only after a press, so the browser is known. */
export function InstallSteps() {
  const [isAndroidBrowser] = useState(isAndroidClientUserAgent);
  const [isIos] = useState(
    () =>
      /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );

  return isIos ? (
    <ol className="space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 p-4 text-sm leading-relaxed text-[var(--text-secondary)]">
      <li>
        <strong className="text-[var(--text-primary)]">1.</strong>{" "}
        Make sure this page is open in{" "}
        <strong className="text-[var(--text-primary)]">Safari</strong>{" "}
        on your iPhone or iPad.
      </li>
      <li className="flex items-center gap-1.5">
        <strong className="text-[var(--text-primary)]">2.</strong>{" "}
        Tap the{" "}
        <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-semibold text-[var(--text-primary)]">
          <Share className="h-3 w-3" /> Share
        </span>{" "}
        button at the bottom bar.
      </li>
      <li>
        <strong className="text-[var(--text-primary)]">3.</strong>{" "}
        Scroll down and tap{" "}
        <strong className="text-[var(--text-primary)]">
          Add to Home Screen
        </strong>{" "}
        → <strong className="text-[var(--text-primary)]">Add</strong>.
      </li>
    </ol>
  ) : (
    <ol className="space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 p-4 text-sm leading-relaxed text-[var(--text-secondary)]">
      <li>
        <strong className="text-[var(--text-primary)]">
          {isAndroidBrowser ? "Android Chrome:" : "Android Chrome / Samsung Internet:"}
        </strong>{" "}
        Tap the <strong className="text-[var(--text-primary)]">⋮</strong> menu
        (top right) and select{" "}
        <strong className="text-[var(--text-primary)]">Install app</strong> (or{" "}
        <em>Add to Home screen</em>).
      </li>
      <li>
        <strong className="text-[var(--text-primary)]">
          Desktop Chrome / Edge:
        </strong>{" "}
        Click the{" "}
        <strong className="text-[var(--text-primary)]">Install</strong> icon in the
        address bar.
      </li>
    </ol>
  );
}

/** The install button of the front page, with the steps in a window. */
export function PwaInstallButton({ className = "" }: { className?: string }) {
  const install = useInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (install.installed) return null;

  return (
    <>
      <button
        type="button"
        onClick={async () => {
          if (!(await install.prompt())) setGuideOpen(true);
        }}
        className={`surface-glass inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface)] ${className}`}
      >
        <Download className="h-4 w-4 text-[var(--accent-primary)]" />
        <span>{install.canPrompt ? "Install Mobile App" : "Get Mobile App"}</span>
      </button>

      {/* Clean Fallback Instructions Modal (iOS Safari or browsers without native prompt trigger) */}
      <AnimatePresence>
        {guideOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={() => setGuideOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              className="surface-card w-full max-w-md space-y-4 rounded-t-[24px] p-6 sm:rounded-[24px]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/icons/icon-192.png"
                    alt="Aurelia App Icon"
                    className="h-12 w-12 rounded-2xl shadow-sm"
                  />
                  <div>
                    <h3 className="font-editorial text-2xl text-[var(--text-primary)]">
                      Install Aurelia App
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Full-screen home screen app with offline shell
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
                  aria-label="Close install guide"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <InstallSteps />

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="btn-bloom w-full rounded-xl bg-[var(--accent-primary)] py-2.5 text-xs font-semibold text-[var(--accent-primary-ink)]"
              >
                Got It
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

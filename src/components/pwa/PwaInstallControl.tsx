"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Download, Share, Smartphone, X } from "lucide-react";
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

/**
 * Interactive one-tap mobile/desktop PWA install button & iOS Safari guide modal.
 */
export function PwaInstallButton({
  variant = "button",
  className = "",
}: {
  variant?: "button" | "card" | "compact";
  className?: string;
}) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isNativeApp, setIsNativeApp] = useState(false);
  const [isAndroidBrowser, setIsAndroidBrowser] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const native = Boolean(getNativeBridge());
    setIsNativeApp(native);
    setIsAndroidBrowser(isAndroidClientUserAgent());

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const standalone =
      native ||
      window.matchMedia("(display-mode: standalone)").matches ||
      nav.standalone === true;
    setIsInstalled(standalone);

    const ua = nav.userAgent || "";
    const iosDevice =
      /iPad|iPhone|iPod/i.test(ua) ||
      (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
    setIsIos(iosDevice);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setJustInstalled(true);
      setGuideOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const result = await deferredPrompt.userChoice;
        if (result.outcome === "accepted") {
          setJustInstalled(true);
        }
        setDeferredPrompt(null);
        return;
      } catch {
        setDeferredPrompt(null);
      }
    }
    setGuideOpen(true);
  };

  if ((isInstalled || isNativeApp) && variant !== "card") {
    return null;
  }

  return (
    <>
      {variant === "card" ? (
        <div className="surface-card space-y-3 p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <Smartphone className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                  Mobile &amp; Desktop App
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {isNativeApp
                    ? "Running in Aurelia Android App."
                    : isInstalled
                    ? "Running in standalone PWA app mode — safe, instant & encrypted."
                    : "Install Aurelia on your phone or desktop home screen (Play-safe PWA)."}
                </p>
              </div>
            </div>

            {isInstalled || isNativeApp || justInstalled ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-secondary)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--accent-secondary)]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Installed
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95"
              >
                <Download className="h-3.5 w-3.5" />
                {deferredPrompt ? "Install App" : "How to Install"}
              </button>
            )}
          </div>
        </div>
      ) : variant === "compact" ? (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className={`inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-primary)] ${className}`}
        >
          <Download className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className={`surface-glass inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface)] ${className}`}
        >
          <Download className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>{deferredPrompt ? "Install Mobile App" : "Get Mobile App"}</span>
        </button>
      )}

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

              {isIos ? (
                <ol className="space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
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
                <ol className="space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <li>
                    <strong className="text-[var(--text-primary)]">
                      {isAndroidBrowser ? "Android Chrome:" : "Android Chrome / Samsung Internet:"}
                    </strong>{" "}
                    Tap the <strong className="text-[var(--text-primary)]">⋮</strong> menu
                    (top right) and select{" "}
                    <strong className="text-[var(--text-primary)]">Install app</strong> (or{" "}
                    <em>Add to Home screen</em>). Runs natively with zero Play Protect warnings.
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
              )}

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="w-full rounded-xl bg-[var(--accent-primary)] py-2.5 text-xs font-semibold text-[var(--accent-primary-ink)]"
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

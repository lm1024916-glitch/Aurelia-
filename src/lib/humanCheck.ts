/**
 * Supabase wants proof that a person, not a robot, is signing in by email (hCaptcha).
 * The site key is public. Its secret half lives only in Supabase.
 */
const SITE_KEY = process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY?.trim() || "";

export const HUMAN_CHECK_ON = Boolean(SITE_KEY);

/** Pages whose security header in next.config.ts lets hCaptcha load. */
const ALLOWED_PAGES = ["/", "/auth"];

const PATIENCE_MS = 20_000;

type HCaptcha = {
  render: (target: HTMLElement, options: Record<string, unknown>) => string;
  execute: (widget: string, options: { async: true }) => Promise<{ response: string }>;
  getResponse: (widget: string) => string;
  reset: (widget: string) => void;
};

declare global {
  interface Window {
    hcaptcha?: HCaptcha;
    onHumanCheckReady?: () => void;
  }
}

let ready: Promise<{ api: HCaptcha; widget: string }> | null = null;
let puzzleOpen = false;

const giveUpAfter = (stillFine: () => boolean) =>
  new Promise<never>((_, reject) => {
    setTimeout(() => {
      if (!stillFine()) reject("network-error");
    }, PATIENCE_MS);
  });

/** Moving here from another page keeps that page's header, which blocks hCaptcha. */
export function reloadIfHumanCheckIsBlocked() {
  const [loaded] = performance.getEntriesByType("navigation");
  if (HUMAN_CHECK_ON && loaded && !ALLOWED_PAGES.includes(new URL(loaded.name).pathname)) {
    window.location.reload();
  }
}

/** Loads hCaptcha ahead of time, so the button answers at once. Safe to call often. */
export function prepareHumanCheck() {
  if (!HUMAN_CHECK_ON) return null;
  if (ready) return ready;

  const script = document.createElement("script");
  const loading = new Promise<{ api: HCaptcha; widget: string }>((resolve, reject) => {
    window.onHumanCheckReady = () => {
      const api = window.hcaptcha;
      if (!api) return reject("network-error");
      const target = document.body.appendChild(document.createElement("div"));
      const widget = api.render(target, {
        sitekey: SITE_KEY,
        size: "invisible",
        theme:
          document.documentElement.dataset.theme === "midnight-obsidian" ? "dark" : "light",
        "open-callback": () => {
          puzzleOpen = true;
        },
      });
      resolve({ api, widget });
    };
    script.onerror = () => reject("network-error");
    script.async = true;
    script.src =
      "https://js.hcaptcha.com/1/api.js?onload=onHumanCheckReady&render=explicit&recaptchacompat=off";
    document.head.append(script);
  });

  ready = Promise.race([loading, giveUpAfter(() => false)]);
  ready.catch(() => {
    // The next try starts fresh.
    ready = null;
    script.remove();
  });
  return ready;
}

/** The proof for one request to Supabase. It works once, so ask again for every request. */
export async function getHumanToken(): Promise<string | undefined> {
  const prepared = await prepareHumanCheck();
  if (!prepared) return undefined;
  const { api, widget } = prepared;
  if (api.getResponse(widget)) api.reset(widget);
  puzzleOpen = false;
  // A puzzle may take a person a while. Without one, no answer means something blocks it.
  const { response } = await Promise.race([
    api.execute(widget, { async: true }),
    giveUpAfter(() => puzzleOpen),
  ]);
  return response;
}

export function humanCheckMessage(reason: unknown): string {
  if (reason === "challenge-closed" || reason === "challenge-expired") {
    return "The check that you are a person was not finished. Press the button again to finish it.";
  }
  if (reason === "rate-limited") {
    return "Too many tries. Wait a minute, then press the button again.";
  }
  return "The check that you are a person did not load. Check your connection, turn off any ad blocker for this page, and try again.";
}

/** Supabase's own words for a refused check mean nothing to a visitor. */
export function emailSignInMessage(error: { code?: string; message: string }): string {
  if (error.code !== "captcha_failed") return error.message;
  return HUMAN_CHECK_ON
    ? "The check that you are a person did not go through. Please press the button again."
    : "Signing in by email is paused right now. Please continue with Google, or try again later.";
}

(() => {
  const TRUSTED_AURELIA_ORIGINS = new Set([
    "https://aurelia-planner.fly.dev",
    // The earlier address still works.
    "https://aurelia-zeta-six.vercel.app",
    "http://localhost:3000",
    "https://localhost:3000",
  ]);
  const STORAGE_KEY = "aureliaShieldConfig";
  const OVERLAY_ID = "aurelia-distraction-shield-overlay";

  const currentOrigin = window.location.origin;

  function isTrustedOriginTab() {
    return TRUSTED_AURELIA_ORIGINS.has(currentOrigin);
  }

  function sanitizeConfig(raw) {
    if (!raw || typeof raw !== "object") return null;
    const strictEndsAtMs =
      typeof raw.strictEndsAtMs === "number" && Number.isFinite(raw.strictEndsAtMs)
        ? raw.strictEndsAtMs
        : null;
    const strictModeActive = Boolean(
      raw.strictModeActive && strictEndsAtMs && strictEndsAtMs > Date.now()
    );
    const rules = Array.isArray(raw.blockingRules)
      ? raw.blockingRules
          .slice(0, 50)
          .filter(
            (r) =>
              r &&
              typeof r === "object" &&
              typeof r.pattern === "string" &&
              r.pattern.trim().length > 0
          )
          .map((r) => ({
            key: String(r.key || "").slice(0, 64),
            label: String(r.label || r.key || "Blocked Target").slice(0, 80),
            pattern: String(r.pattern)
              .replace(/[^a-zA-Z0-9._:/?=&*-]/g, "")
              .trim()
              .slice(0, 160),
            hostname: String(r.hostname || "")
              .replace(/[^a-zA-Z0-9.-]/g, "")
              .toLowerCase()
              .trim()
              .slice(0, 120),
            allowCoreFeatures: Boolean(r.allowCoreFeatures),
            scheduleWindow: String(r.scheduleWindow || "All day").slice(0, 40),
          }))
          .filter((r) => r.pattern.length > 0)
      : [];
    return {
      version: 2,
      strictModeActive,
      strictEndsAtMs: strictModeActive ? strictEndsAtMs : null,
      blockingRules: rules,
      syncedAt: Date.now(),
    };
  }

  function setupTrustedBridge() {
    function sendPong() {
      window.postMessage(
        { source: "aurelia-shield-extension", type: "AURELIA_SHIELD_PONG" },
        currentOrigin
      );
    }

    window.addEventListener("message", (event) => {
      if (event.source !== window || event.origin !== currentOrigin) return;
      const data = event.data;
      if (!data || data.source !== "aurelia-web-app") return;

      if (data.type === "AURELIA_SHIELD_PING") {
        sendPong();
        return;
      }

      if (data.type === "AURELIA_SHIELD_SYNC") {
        const nextConfig = sanitizeConfig(data.payload);
        if (!nextConfig) return;

        chrome.storage.local.get([STORAGE_KEY], (result) => {
          const existing = result ? result[STORAGE_KEY] : null;
          const existingStrictActive = Boolean(
            existing &&
              existing.strictModeActive &&
              typeof existing.strictEndsAtMs === "number" &&
              existing.strictEndsAtMs > Date.now()
          );

          // Prevent lock downgrades while an active timed Strict Lock has not finished
          if (
            existingStrictActive &&
            (!nextConfig.strictModeActive ||
              (nextConfig.strictEndsAtMs || 0) < existing.strictEndsAtMs)
          ) {
            nextConfig.strictModeActive = true;
            nextConfig.strictEndsAtMs = existing.strictEndsAtMs;
            if (
              Array.isArray(existing.blockingRules) &&
              existing.blockingRules.length > nextConfig.blockingRules.length
            ) {
              nextConfig.blockingRules = existing.blockingRules;
            }
          }

          chrome.storage.local.set({ [STORAGE_KEY]: nextConfig });
          sendPong();
        });
      }
    });

    window.postMessage(
      { source: "aurelia-shield-extension", type: "AURELIA_SHIELD_READY" },
      currentOrigin
    );
  }

  function hostMatches(currentHost, patternHost) {
    const cleanCurr = currentHost.toLowerCase().replace(/^www\./, "");
    const cleanPat = patternHost.toLowerCase().replace(/^(\*\.|www\.)/, "");
    if (!cleanPat) return false;
    return cleanCurr === cleanPat || cleanCurr.endsWith("." + cleanPat);
  }

  function parseScheduleActive(scheduleWindow) {
    if (!scheduleWindow || scheduleWindow === "All day") return true;
    const match = /^(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})$/.exec(
      scheduleWindow.trim()
    );
    if (!match) return true;
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const startMinutes = Number(match[1]) * 60 + Number(match[2]);
    const endMinutes = Number(match[3]) * 60 + Number(match[4]);
    if (startMinutes <= endMinutes) {
      return nowMinutes >= startMinutes && nowMinutes <= endMinutes;
    }
    return nowMinutes >= startMinutes || nowMinutes <= endMinutes;
  }

  function findMatchingRule(config) {
    if (!config || !Array.isArray(config.blockingRules)) return null;
    const currHost = window.location.hostname;
    const currPath = (window.location.pathname || "/").toLowerCase();

    for (const rule of config.blockingRules) {
      if (!parseScheduleActive(rule.scheduleWindow)) continue;
      const parts = String(rule.pattern || "").split("/");
      const patHost = rule.hostname || parts[0] || "";
      if (!hostMatches(currHost, patHost)) continue;

      if (!rule.allowCoreFeatures) {
        return rule;
      }

      const rawPath = "/" + parts.slice(1).join("/");
      const normalizedPrefix = rawPath
        .toLowerCase()
        .replace(/\*+$/g, "")
        .replace(/\/+$/g, "");

      if (!normalizedPrefix || normalizedPrefix === "/") {
        return rule;
      }

      if (
        currPath === normalizedPrefix ||
        currPath.startsWith(normalizedPrefix + "/") ||
        (normalizedPrefix === "/reels" && currPath.startsWith("/reel/"))
      ) {
        return rule;
      }
    }
    return null;
  }

  function formatCountdown(endsAtMs) {
    const remainingSec = Math.max(0, Math.floor((endsAtMs - Date.now()) / 1000));
    const hrs = Math.floor(remainingSec / 3600);
    const mins = Math.floor((remainingSec % 3600) / 60);
    const secs = remainingSec % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function pauseAllMedia() {
    document.querySelectorAll("video, audio").forEach((el) => {
      try {
        el.pause();
        el.muted = true;
      } catch {
        // Ignore cross-frame media restrictions
      }
    });
  }

  let countdownInterval = null;

  function removeOverlay() {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
    const existing = document.getElementById(OVERLAY_ID);
    if (existing) existing.remove();
  }

  function renderOverlay(rule, config) {
    pauseAllMedia();

    const mountTarget = document.body || document.documentElement;
    if (!mountTarget) return;

    let overlay = document.getElementById(OVERLAY_ID);
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = OVERLAY_ID;
      overlay.style.cssText =
        "position:fixed;inset:0;z-index:2147483647;background:rgba(15,17,21,0.97);color:#f5f2ed;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,-apple-system,sans-serif;";
      mountTarget.appendChild(overlay);
    }

    while (overlay.firstChild) {
      overlay.removeChild(overlay.firstChild);
    }

    const card = document.createElement("div");
    card.style.cssText =
      "max-width:440px;width:100%;border-radius:24px;border:1px solid rgba(255,255,255,0.14);background:#171a21;padding:28px;text-align:center;box-shadow:0 24px 64px rgba(0,0,0,0.55);";

    const eyebrow = document.createElement("p");
    eyebrow.textContent = "AURELIA DISTRACTION SHIELD";
    eyebrow.style.cssText =
      "margin:0;font-size:11px;letter-spacing:0.18em;color:#d69e66;font-weight:700;";

    const heading = document.createElement("h1");
    heading.textContent = rule.allowCoreFeatures
      ? `${rule.label} Protected`
      : `${rule.label} Blocked`;
    heading.style.cssText =
      "margin:12px 0 8px;font-size:24px;font-weight:600;color:#faf8f5;";

    const desc = document.createElement("p");
    desc.textContent = rule.allowCoreFeatures
      ? "Short-form distraction feed is shielded right now. Core messages and search remain open."
      : "Full domain blocking is active for this platform until your Aurelia shield is unlocked.";
    desc.style.cssText =
      "margin:0 0 18px;font-size:13px;line-height:1.6;color:#c3bdb4;";

    card.appendChild(eyebrow);
    card.appendChild(heading);
    card.appendChild(desc);

    const strictEndsAtMs =
      config && config.strictModeActive ? config.strictEndsAtMs : null;

    if (strictEndsAtMs && strictEndsAtMs > Date.now()) {
      const lockBadge = document.createElement("div");
      lockBadge.style.cssText =
        "margin:0 auto 18px;display:inline-block;padding:8px 14px;border-radius:999px;background:rgba(214,158,102,0.16);border:1px solid rgba(214,158,102,0.38);color:#f3cb9d;font-size:12px;font-weight:600;";

      const refreshTimerText = () => {
        if (Date.now() >= strictEndsAtMs) {
          removeOverlay();
          return;
        }
        lockBadge.textContent = `Strict Lock Active · ${formatCountdown(strictEndsAtMs)} left`;
      };
      refreshTimerText();
      if (countdownInterval) clearInterval(countdownInterval);
      countdownInterval = setInterval(refreshTimerText, 1000);
      card.appendChild(lockBadge);
    }

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:10px;justify-content:center;flex-wrap:wrap;";

    if (rule.allowCoreFeatures) {
      const safeBtn = document.createElement("button");
      safeBtn.type = "button";
      safeBtn.textContent = "Go to Safe Core App";
      safeBtn.style.cssText =
        "cursor:pointer;border:none;border-radius:14px;padding:11px 18px;background:#c26a4a;color:#fff;font-size:13px;font-weight:600;";
      safeBtn.addEventListener("click", () => {
        const host = window.location.hostname.toLowerCase();
        if (host.includes("instagram.com")) {
          window.location.replace("https://www.instagram.com/direct/inbox/");
        } else if (host.includes("youtube.com")) {
          window.location.replace("https://www.youtube.com/feed/subscriptions");
        } else {
          window.location.replace(window.location.origin);
        }
      });
      actions.appendChild(safeBtn);
    }

    const aureliaLink = document.createElement("a");
    aureliaLink.href = "https://aurelia-planner.fly.dev/wellbeing";
    aureliaLink.textContent = "Open Aurelia Shield";
    aureliaLink.style.cssText =
      "text-decoration:none;border:1px solid rgba(255,255,255,0.18);border-radius:14px;padding:11px 18px;background:transparent;color:#faf8f5;font-size:13px;font-weight:600;";
    actions.appendChild(aureliaLink);

    card.appendChild(actions);
    overlay.appendChild(card);
  }

  function setupBlocker() {
    let latestConfig = null;
    let lastHref = window.location.href;

    function evaluate() {
      const matched = findMatchingRule(latestConfig);
      if (matched) {
        renderOverlay(matched, latestConfig);
      } else {
        removeOverlay();
      }
    }

    function loadAndEvaluate() {
      chrome.storage.local.get([STORAGE_KEY], (result) => {
        latestConfig = result ? result[STORAGE_KEY] || null : null;
        evaluate();
      });
    }

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === "local" && changes[STORAGE_KEY]) {
        latestConfig = changes[STORAGE_KEY].newValue || null;
        evaluate();
      }
    });

    const wrapHistory = (method) => {
      const orig = history[method];
      if (typeof orig !== "function") return;
      history[method] = function (...args) {
        const ret = orig.apply(this, args);
        setTimeout(evaluate, 40);
        return ret;
      };
    };
    wrapHistory("pushState");
    wrapHistory("replaceState");

    window.addEventListener("popstate", () => setTimeout(evaluate, 40));
    window.addEventListener("yt-navigate-finish", () => setTimeout(evaluate, 40));

    setInterval(() => {
      if (window.location.href !== lastHref) {
        lastHref = window.location.href;
        evaluate();
      } else if (document.getElementById(OVERLAY_ID)) {
        pauseAllMedia();
      }
    }, 800);

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", loadAndEvaluate, { once: true });
    }
    loadAndEvaluate();
  }

  if (isTrustedOriginTab()) {
    setupTrustedBridge();
  } else {
    setupBlocker();
  }
})();

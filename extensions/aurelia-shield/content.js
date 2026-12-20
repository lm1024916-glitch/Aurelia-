// Aurelia Shield Companion Content Script
// Blocks short-form video feeds (/shorts, /reels, /foryou) while keeping DMs, search, and standard videos usable.

(function initAureliaShield() {
  const host = window.location.hostname;

  function renderRedirectNotice(serviceName, safeUrl) {
    if (document.getElementById("aurelia-shield-banner")) return;
    const root = document.body || document.documentElement;
    root.replaceChildren();

    const wrap = document.createElement("div");
    wrap.id = "aurelia-shield-banner";
    wrap.style.cssText =
      "min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#FAF8F5;color:#1F1D1B;font-family:system-ui,sans-serif;padding:24px;text-align:center;";

    const card = document.createElement("div");
    card.style.cssText =
      "max-width:420px;border:1px solid #E8E2D9;background:#FFFFFF;border-radius:24px;padding:32px;box-shadow:0 18px 40px rgba(0,0,0,0.06);";

    const badge = document.createElement("p");
    badge.style.cssText =
      "font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#B85A3A;margin:0 0 8px;";
    badge.textContent = "Aurelia Pro Shield";

    const heading = document.createElement("h1");
    heading.style.cssText = "font-size:24px;margin:0 0 12px;";
    heading.textContent = `${serviceName} Feed Paused`;

    const desc = document.createElement("p");
    desc.style.cssText =
      "font-size:14px;line-height:1.6;color:#5D5751;margin:0 0 20px;";
    desc.textContent =
      "Short-form video feeds are blocked to protect your focus. Search, messages, and standard content remain completely open.";

    const link = document.createElement("a");
    link.href = safeUrl;
    link.style.cssText =
      "display:inline-block;background:#B85A3A;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:10px 20px;border-radius:14px;";
    link.textContent = "Continue to Core App";

    card.append(badge, heading, desc, link);
    wrap.appendChild(card);
    root.appendChild(wrap);
  }

  function checkAndEnforce() {
    const path = window.location.pathname;
    if (host.includes("youtube.com")) {
      if (path.startsWith("/shorts")) {
        renderRedirectNotice("YouTube Shorts", "https://www.youtube.com/feed/subscriptions");
        return;
      }
      document
        .querySelectorAll("ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer")
        .forEach((el) => {
          el.style.display = "none";
        });
    } else if (host.includes("instagram.com")) {
      if (path.startsWith("/reels")) {
        renderRedirectNotice("Instagram Reels", "https://www.instagram.com/direct/inbox/");
      }
    } else if (host.includes("tiktok.com")) {
      if (path === "/" || path.startsWith("/foryou")) {
        renderRedirectNotice("TikTok For You", "https://www.tiktok.com/messages");
      }
    }
  }

  checkAndEnforce();
  window.addEventListener("yt-navigate-finish", checkAndEnforce);
  const observer = new MutationObserver(checkAndEnforce);
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();

import type {
  StrictTimerLockState,
  WellbeingAppLimit,
  WellbeingBlockingRule,
} from "@/types/wellbeing";

export interface BlockingRulePreset {
  target_key: string;
  target_name: string;
  target_pattern: string;
  allowed_sections: string;
  block_feed_only: boolean;
  allow_core_features: boolean;
  schedule_window: string;
}

export const DEFAULT_BLOCKING_PRESETS: BlockingRulePreset[] = [
  {
    target_key: "instagram-reels",
    target_name: "Instagram Reels",
    target_pattern: "instagram.com/reels/*",
    allowed_sections: "Direct Messages, Search, Profiles & Stories",
    block_feed_only: true,
    allow_core_features: true,
    schedule_window: "All day",
  },
  {
    target_key: "youtube-shorts",
    target_name: "YouTube Shorts",
    target_pattern: "youtube.com/shorts/*",
    allowed_sections: "Search, Standard Videos, Playlists & Subscriptions",
    block_feed_only: true,
    allow_core_features: true,
    schedule_window: "All day",
  },
  {
    target_key: "tiktok-foryou",
    target_name: "TikTok For You",
    target_pattern: "tiktok.com/foryou*",
    allowed_sections: "Inbox & Direct Search",
    block_feed_only: true,
    allow_core_features: true,
    schedule_window: "09:00 - 22:00",
  },
  {
    target_key: "x-home-feed",
    target_name: "X / Twitter For You",
    target_pattern: "x.com/home*",
    allowed_sections: "Direct Messages, Search & Bookmarks",
    block_feed_only: true,
    allow_core_features: true,
    schedule_window: "09:00 - 18:00",
  },
  {
    target_key: "reddit-popular",
    target_name: "Reddit Popular Feed",
    target_pattern: "reddit.com/r/popular*",
    allowed_sections: "Subscribed Threads, Search & Inbox",
    block_feed_only: true,
    allow_core_features: true,
    schedule_window: "All day",
  },
];

export interface AppLimitPreset {
  app_key: string;
  app_name: string;
  daily_limit_minutes: number;
  schedule_window: string;
}

export const DEFAULT_APP_LIMIT_PRESETS: AppLimitPreset[] = [
  {
    app_key: "instagram",
    app_name: "Instagram",
    daily_limit_minutes: 20,
    schedule_window: "09:00 - 22:00",
  },
  {
    app_key: "youtube",
    app_name: "YouTube",
    daily_limit_minutes: 35,
    schedule_window: "09:00 - 23:00",
  },
  {
    app_key: "tiktok",
    app_name: "TikTok",
    daily_limit_minutes: 15,
    schedule_window: "12:00 - 21:00",
  },
  {
    app_key: "reddit",
    app_name: "Reddit",
    daily_limit_minutes: 25,
    schedule_window: "09:00 - 22:00",
  },
];

export function mergeBlockingRulesWithPresets(
  saved: WellbeingBlockingRule[],
  userId: string
): WellbeingBlockingRule[] {
  const byKey = new Map(saved.map((r) => [r.target_key, r]));
  const merged: WellbeingBlockingRule[] = DEFAULT_BLOCKING_PRESETS.map(
    (preset, index) => {
      const existing = byKey.get(preset.target_key);
      if (existing) return existing;
      return {
        id: -(index + 1),
        user_id: userId,
        ...preset,
        is_enabled: false,
        created_at: "",
        updated_at: "",
      };
    }
  );
  for (const row of saved) {
    if (!DEFAULT_BLOCKING_PRESETS.some((p) => p.target_key === row.target_key)) {
      merged.push(row);
    }
  }
  return merged;
}

export function mergeAppLimitsWithPresets(
  saved: WellbeingAppLimit[],
  userId: string
): WellbeingAppLimit[] {
  const byKey = new Map(saved.map((r) => [r.app_key, r]));
  const merged: WellbeingAppLimit[] = DEFAULT_APP_LIMIT_PRESETS.map(
    (preset, index) => {
      const existing = byKey.get(preset.app_key);
      if (existing) return existing;
      return {
        id: -(index + 1),
        user_id: userId,
        ...preset,
        is_enabled: false,
        created_at: "",
        updated_at: "",
      };
    }
  );
  for (const row of saved) {
    if (!DEFAULT_APP_LIMIT_PRESETS.some((p) => p.app_key === row.app_key)) {
      merged.push(row);
    }
  }
  return merged;
}

/**
 * Sanitizes a user-supplied URL or domain pattern to prevent script/filter injection.
 */
export function sanitizeBlockingPattern(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^(?:javascript|data|vbscript|blob|file):/i.test(trimmed)) {
    return "";
  }
  const withoutScheme = trimmed.replace(/^https?:\/\//i, "");
  const cleaned = withoutScheme
    .replace(/[^a-zA-Z0-9._:/?=&*-]/g, "")
    .replace(/\/{2,}/g, "/");
  if (!cleaned || !/[a-zA-Z0-9]/.test(cleaned)) {
    return "";
  }
  return cleaned;
}

/**
 * Extracts a clean lowercase hostname for DNS or full-site blocking rules.
 */
export function extractBlockingHostname(rawPattern: string): string {
  const clean = sanitizeBlockingPattern(rawPattern);
  if (!clean) return "";
  const hostPort = clean.split(/[/?#]/)[0] ?? "";
  const withoutWildcard = hostPort.replace(/^\*\./, "").split(":")[0] ?? "";
  const normalized = withoutWildcard.toLowerCase().trim();
  if (!normalized || !normalized.includes(".")) {
    return normalized;
  }
  return normalized.replace(/^www\./, "");
}

/**
 * Resolves the effective pattern: feed-only path when allow_core_features is true,
 * or full domain wildcard (`domain/*`) when full app/site blocking is selected.
 */
export function resolveEffectiveBlockingPattern(
  rule: WellbeingBlockingRule
): string {
  const clean = sanitizeBlockingPattern(rule.target_pattern);
  if (!clean) return "";
  if (rule.allow_core_features) {
    return clean;
  }
  const host = extractBlockingHostname(clean);
  return host ? `${host}/*` : clean;
}

/**
 * Returns unique hostnames for OS-level Private DNS (NextDNS / Control D) blocking on mobile.
 */
export function buildAndroidDnsHostnames(
  rules: WellbeingBlockingRule[]
): string[] {
  const seen = new Set<string>();
  const hosts: string[] = [];
  const pushHost = (h: string) => {
    if (h && !seen.has(h)) {
      seen.add(h);
      hosts.push(h);
    }
  };
  for (const rule of rules) {
    if (!rule.is_enabled) continue;
    const host = extractBlockingHostname(rule.target_pattern);
    if (!host) continue;
    pushHost(host);
    if (host === "instagram.com") {
      pushHost("i.instagram.com");
      pushHost("cdninstagram.com");
    } else if (host === "youtube.com") {
      pushHost("m.youtube.com");
      pushHost("youtu.be");
    }
  }
  return hosts;
}

export interface CompanionExtensionPayload {
  version: number;
  exportedAt: string;
  strictModeActive: boolean;
  strictEndsAtMs: number | null;
  blockingRules: Array<{
    key: string;
    label: string;
    pattern: string;
    hostname: string;
    allowCoreFeatures: boolean;
    scheduleWindow: string;
  }>;
  appLimits: Array<{
    key: string;
    name: string;
    dailyLimitMinutes: number;
  }>;
}

export function buildCompanionExtensionPayload(
  rules: WellbeingBlockingRule[],
  limits: WellbeingAppLimit[],
  strictLock: StrictTimerLockState | null
): CompanionExtensionPayload {
  const isStrictActive = Boolean(
    strictLock &&
      strictLock.strictMode &&
      strictLock.endsAtMs > Date.now()
  );
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    strictModeActive: isStrictActive,
    strictEndsAtMs: isStrictActive ? strictLock?.endsAtMs ?? null : null,
    blockingRules: rules
      .filter((r) => r.is_enabled)
      .map((r) => ({
        key: r.target_key,
        label: r.target_name,
        pattern: resolveEffectiveBlockingPattern(r),
        hostname: extractBlockingHostname(r.target_pattern),
        allowCoreFeatures: r.allow_core_features,
        scheduleWindow: r.schedule_window,
      }))
      .filter((r) => Boolean(r.pattern)),
    appLimits: limits
      .filter((l) => l.is_enabled)
      .map((l) => ({
        key: l.app_key,
        name: l.app_name,
        dailyLimitMinutes: l.daily_limit_minutes,
      })),
  };
}

export function buildContentBlockerFilterList(
  rules: WellbeingBlockingRule[]
): string {
  const enabled = rules.filter((r) => r.is_enabled);
  if (enabled.length === 0) {
    return "! Enable one or more Targeted Blocking rules in Aurelia to generate filter entries.";
  }
  const lines = [
    "! Aurelia Targeted Distraction Shield Rules",
    "! Compatible with AdGuard, uBlock Origin & Safari Content Blockers",
  ];
  for (const rule of enabled) {
    const cleanPattern = resolveEffectiveBlockingPattern(rule);
    if (cleanPattern) {
      lines.push(`||${cleanPattern}`);
    }
  }
  return lines.join("\n");
}

export function buildCompanionExtensionConfig(
  rules: WellbeingBlockingRule[],
  limits: WellbeingAppLimit[],
  strictLock: StrictTimerLockState | null
): string {
  return JSON.stringify(
    buildCompanionExtensionPayload(rules, limits, strictLock),
    null,
    2
  );
}

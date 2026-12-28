export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback = "/today"
): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /[\r\n\t\0]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

const VALID_HOST_REGEX = /^[a-z0-9.-]+(:\d{1,5})?$/i;

const PROJECT_VERCEL_PREVIEW_REGEX = /^aurelia-[a-z0-9-]+-bikash-5072\.vercel\.app$/i;

function isTrustedForwardedHost(
  candidate: string,
  primaryHost: string | null
): boolean {
  if (!VALID_HOST_REGEX.test(candidate)) return false;
  const bare = candidate.split(":")[0].toLowerCase();
  if (primaryHost && bare === primaryHost.split(":")[0].toLowerCase()) {
    return true;
  }
  const maybeProcess = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process;
  const isProd = maybeProcess?.env?.NODE_ENV === "production";

  if (bare === "aurelia-zeta-six.vercel.app" || PROJECT_VERCEL_PREVIEW_REGEX.test(bare)) {
    return true;
  }

  if (!isProd && (bare === "localhost" || bare === "127.0.0.1" || bare.endsWith(".trycloudflare.com"))) {
    return true;
  }

  const vercelEnvHosts = [
    maybeProcess?.env?.VERCEL_URL,
    maybeProcess?.env?.VERCEL_BRANCH_URL,
    maybeProcess?.env?.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  for (const vh of vercelEnvHosts) {
    if (vh && bare === vh.trim().toLowerCase()) return true;
  }

  const siteOrigin = configuredSiteOrigin();
  return siteOrigin !== null && bare === new URL(siteOrigin).hostname;
}

/** The one address this copy of Aurelia lives at, when NEXT_PUBLIC_SITE_URL names it. */
function configuredSiteOrigin(): string | null {
  const siteUrl = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env?.NEXT_PUBLIC_SITE_URL?.trim();
  if (!siteUrl) return null;
  try {
    const { origin, protocol } = new URL(siteUrl);
    return protocol === "https:" || protocol === "http:" ? origin : null;
  } catch {
    return null;
  }
}

export function resolveSafeRequestOrigin(request: Request): string {
  const { origin } = new URL(request.url);
  const hostHeader = request.headers.get("host");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const rawProto = (request.headers.get("x-forwarded-proto") || "https")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const safeProto = rawProto === "http" ? "http" : "https";

  // Some hosts, such as AWS Amplify, copy x-forwarded-host into Host, so a visitor
  // could fake both. With a named address, any host we don't know means that address.
  const siteOrigin = configuredSiteOrigin();

  if (forwardedHost) {
    const cleanForwarded = forwardedHost.split(",")[0].trim();
    if (isTrustedForwardedHost(cleanForwarded, siteOrigin ? null : hostHeader)) {
      return `${safeProto}://${cleanForwarded}`;
    }
  }

  if (siteOrigin && !isTrustedForwardedHost(hostHeader?.trim() ?? "", null)) {
    return siteOrigin;
  }

  if (hostHeader && VALID_HOST_REGEX.test(hostHeader.trim())) {
    const isLocal = hostHeader.startsWith("localhost") || hostHeader.startsWith("127.0.0.1");
    const proto = isLocal && origin.startsWith("http://") ? "http" : safeProto;
    return `${proto}://${hostHeader.trim()}`;
  }

  return origin;
}

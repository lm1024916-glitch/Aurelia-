import type { NextConfig } from "next";

const resolvedSupabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  process.env.SUPABASE_URL?.trim();

const resolvedSupabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.SUPABASE_PUBLISHABLE_DEFAULT_KEY?.trim() ||
  process.env.SUPABASE_ANON_KEY?.trim();

// The browser may only talk to this project's Supabase, not any *.supabase.co host.
function resolveSupabaseHost(): string {
  try {
    return new URL(resolvedSupabaseUrl ?? "").host;
  } catch {
    return "jguettksbtovsdhkdtol.supabase.co";
  }
}
const supabaseHost = resolveSupabaseHost();

// React needs eval only for development error overlays.
const scriptSrc =
  process.env.NODE_ENV === "development"
    ? "'self' 'unsafe-inline' 'unsafe-eval'"
    : "'self' 'unsafe-inline'";

// Only /pay may load and talk to Razorpay, and only the sign-in page and the front page
// that leads to it may load hCaptcha. Everywhere else their programs are blocked.
const HCAPTCHA = " https://hcaptcha.com https://*.hcaptcha.com";
const contentSecurityPolicy = ({ razorpay = "", hcaptcha = "" } = {}) =>
  `default-src 'self'; script-src ${scriptSrc}${razorpay}${hcaptcha}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com${hcaptcha}; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https://*.googleusercontent.com data: blob:${razorpay}; media-src 'self' blob: data:; connect-src 'self' https://${supabaseHost} wss://${supabaseHost}${razorpay}${hcaptcha}; frame-src 'self'${razorpay}${hcaptcha}; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self' https://accounts.google.com https://${supabaseHost}${razorpay}; upgrade-insecure-requests;`;

const nextConfig: NextConfig = {
  // Set by the Dockerfile: a small copy that runs without node_modules. Vercel builds its own way.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  devIndicators: false,
  experimental: {
    // Pages prefetched by the menu stay ready for 30 minutes, so switching is
    // instant. They hold no user data: that lives in AureliaProvider.
    staleTimes: { static: 1800 },
  },
  allowedDevOrigins: ["*.trycloudflare.com", "10.101.152.105", "192.168.137.1"],
  env: {
    ...(resolvedSupabaseUrl
      ? { NEXT_PUBLIC_SUPABASE_URL: resolvedSupabaseUrl }
      : {}),
    ...(resolvedSupabaseKey
      ? { NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: resolvedSupabaseKey }
      : {}),
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "*.googleusercontent.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            // Only the app itself may ask for the microphone, for talking with the assistant.
            value: "camera=(), microphone=(self), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(),
          },
        ],
      },
      {
        // The last rule for a header wins.
        source: "/pay",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy({ razorpay: " https://*.razorpay.com" }),
          },
        ],
      },
      ...["/", "/auth"].map((source) => ({
        source,
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy({ hcaptcha: HCAPTCHA }),
          },
        ],
      })),
      {
        // Landscape pictures never change: a new one gets a new folder number.
        source: "/land/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Young_Serif } from "next/font/google";
import {
  getPublicSettings,
  getServerAppContext,
} from "@/lib/auth";
import { resolveAllowedTheme } from "@/lib/plans";
import { THEME_PRESETS } from "@/lib/themes";
import { PwaRegistrar } from "@/components/pwa/PwaInstallControl";
import { AmbientGarden } from "@/components/scenery/AmbientGarden";
import { PetalBurst } from "@/components/scenery/PetalBurst";
import "./globals.css";

const youngSerif = Young_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-serif-loaded",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-loaded",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff2e8" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0f22" },
  ],
};

/** Aurelia also answers at its earlier Vercel address; search engines should list this one. */
const MAIN_ADDRESS = "https://aurelia-planner.fly.dev";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings();
  return {
    metadataBase: new URL(MAIN_ADDRESS),
    alternates: { canonical: "./" },
    title: `${settings.app_title} — Intentional Calendar & Focus`,
    description:
      "A calm, luxury-minimalist calendar, daily focus planner, rollover tracker, and Not-To-Do boundary workspace.",
    manifest: "/manifest.webmanifest",
    applicationName: settings.app_title,
    appleWebApp: {
      capable: true,
      title: settings.app_title,
      statusBarStyle: "default",
    },
    icons: {
      icon: [
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [
        {
          url: "/icons/apple-touch-icon.png",
          sizes: "180x180",
          type: "image/png",
        },
      ],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialTheme = "warm-linen";
  try {
    const ctx = await getServerAppContext();
    initialTheme = ctx.profile
      ? resolveAllowedTheme(
          ctx.profile.theme_preference,
          ctx.profile,
          ctx.settings,
          ctx.isSuperAdmin
        )
      : ctx.settings.default_theme;
  } catch {
    const settings = await getPublicSettings();
    initialTheme = settings.default_theme;
  }

  return (
    <html
      lang="en"
      data-theme={initialTheme}
      data-scroll-behavior="smooth"
      className={`${youngSerif.variable} ${plusJakartaSans.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh antialiased selection:bg-[var(--accent-soft)] selection:text-[var(--accent-primary)]">
        {/* Every page opens on its landscape, so that picture is asked for first. */}
        {THEME_PRESETS.some((theme) => theme.id === initialTheme) && (
          <link rel="preload" as="image" href={`/land/1/${initialTheme}.webp`} fetchPriority="high" />
        )}
        <AmbientGarden />
        <PetalBurst />
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}

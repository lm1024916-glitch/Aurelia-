import type { MetadataRoute } from "next";
import { getPublicSettings } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const settings = await getPublicSettings().catch(() => null);
  const appTitle = settings?.app_title || "Aurelia";

  return {
    id: "/",
    name: `${appTitle} — Intentional Calendar & Focus`,
    short_name: appTitle,
    description:
      "Calm time-blocking calendar, natural-language task entry, 2027 goals, daily habits, and Forest focus rewards.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#fff2e8",
    theme_color: "#fff2e8",
    categories: ["productivity", "lifestyle"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Today's Focus",
        short_name: "Today",
        url: "/today",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Calendar",
        short_name: "Calendar",
        url: "/calendar",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Goals & Forest",
        short_name: "Goals",
        url: "/goals",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Not-To-Do List",
        short_name: "Boundaries",
        url: "/boundaries",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}

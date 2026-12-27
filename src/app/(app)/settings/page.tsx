"use client";

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import {
  Bell,
  ChevronRight,
  Clock,
  Crown,
  Download,
  LifeBuoy,
  LogOut,
  Music2,
  Palette,
  Smartphone,
  Trash2,
  User,
} from "lucide-react";
import { ThemeGrid } from "@/components/layout/ThemeSwitcher";
import { SceneHeader } from "@/components/scenery/SceneHeader";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useInstall } from "@/components/pwa/PwaInstallControl";
import {
  AlertsPanel,
  DataPanel,
  DeletePanel,
  InstallPanel,
  SignOutPanel,
  SongPanel,
  TimePanel,
} from "@/components/settings/panels";
import { ProfilePanel } from "@/components/settings/ProfilePanel";
import { SettingsWindow } from "@/components/settings/SettingsWindow";
import { PlanPanel } from "@/components/wellbeing/PlanPanel";
import { resolveAllowedTheme } from "@/lib/plans";
import { getReminderSongLabel } from "@/lib/reminderMelody";
import { THEME_MAP } from "@/lib/themes";
import { useProfileDetails } from "@/lib/useProfileDetails";
import { resolveReminderSongId } from "@/types/aurelia";

const WINDOWS = {
  profile: "Profile",
  subscription: "Subscription",
  theme: "Theme",
  time: "Time",
  alerts: "Alerts",
  "reminder-song": "Reminder song",
  install: "Get the app",
  data: "Download my data",
  "sign-out": "Sign out?",
  "delete-account": "Delete your account?",
} as const;
type WindowId = keyof typeof WINDOWS;
const isWindow = (id: string | null): id is WindowId => id !== null && Object.hasOwn(WINDOWS, id);

const never = () => () => {};

export default function SettingsPage() {
  const { profile, settings, theme, isPro, isSuperAdmin, pushToast, reminderPlayback } = useAurelia();
  const router = useRouter();
  const install = useInstall();
  const details = useProfileDetails();
  const inBrowser = useSyncExternalStore(never, () => true, () => false);

  // The open window is part of the address, so the phone's Back button closes it.
  const asked = useSearchParams().get("open");
  const open = inBrowser && isWindow(asked) && !(asked === "delete-account" && isSuperAdmin) ? asked : null;
  const pushed = useRef(false);
  const [busy, setBusy] = useState(false);
  const show = (id: WindowId) => {
    pushed.current = true;
    window.history.pushState(null, "", `/settings?open=${id}`);
  };
  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", "/settings");
    }
  }, []);

  useEffect(() => {
    // Older links name the setting after a #.
    const old = window.location.hash.slice(1);
    if (isWindow(old)) router.replace(`/settings?open=${old}`, { scroll: false });
    if (new URLSearchParams(window.location.search).get("checkout") === "cancelled") {
      pushToast("Payment cancelled. No charge was made.", "info");
      router.replace("/settings", { scroll: false });
    }
  }, [pushToast, router]);

  const song = resolveReminderSongId(profile.reminder_song);
  const row = (id: WindowId, icon: typeof User, color: string, value: string) => (
    <Row icon={icon} color={color} title={WINDOWS[id].replace("?", "").replace(" your", "")} value={value} onOpen={() => show(id)} />
  );

  return (
    <div className="space-y-5 sm:space-y-8">
      <SceneHeader
        label="Settings"
        title="Make yourself at home"
        description="Tap anything to change it."
        prop="cottage"
      />

      <div className="grid items-start gap-5 md:grid-cols-2 md:gap-6">
        <div className="space-y-5 md:space-y-6">
          <Group title="You">
            {row("profile", User, "--bloom-1", details.status === "ready" && !details.details ? "Add your age" : profile.full_name || profile.email)}
            {row("subscription", Crown, "--bloom-2", isPro ? `${settings.app_title} Pro` : "Free plan")}
          </Group>
          <Group title="Look and sound">
            {row("theme", Palette, "--bloom-4", THEME_MAP[resolveAllowedTheme(theme, profile, settings, isSuperAdmin)].name)}
            {row("time", Clock, "--petal-3", profile.time_format === "12h" ? "12-hour, 2:30 PM" : "24-hour, 14:30")}
            {row("alerts", Bell, "--bloom-2", profile.notifications_enabled ? "On" : "Off")}
            {row("reminder-song", Music2, "--leaf", song === "off" ? "Off" : getReminderSongLabel(song, reminderPlayback.customSongName))}
          </Group>
        </div>
        <div className="space-y-5 md:space-y-6">
          <Group title="App and data">
            {row("install", Smartphone, "--petal-3", install.installed ? "Installed" : "Put it on your home screen")}
            {row("data", Download, "--leaf", "Everything we keep about you")}
            <Row icon={LifeBuoy} color="--bloom-4" title="Support" value="Ask a question or report a problem" href="/support" />
          </Group>
          <Group title="Account">
            {row("sign-out", LogOut, "--bloom-2", profile.email)}
            {!isSuperAdmin && row("delete-account", Trash2, "--bloom-1", "Remove everything for good")}
          </Group>
        </div>
      </div>

      <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-5 text-sm text-[var(--text-secondary)]">
        {[
          ["Privacy Policy", "/privacy"],
          ["Terms of Service", "/terms"],
          ["How deletion works", "/delete-account"],
        ].map(([name, href]) => (
          <Link key={href} href={href} className="inline-flex min-h-11 items-center underline hover:text-[var(--text-primary)]">
            {name}
          </Link>
        ))}
      </nav>

      {inBrowser && (
        <AnimatePresence>
          {open && (
            <SettingsWindow key={open} title={WINDOWS[open]} locked={busy} onClose={close}>
              {open === "profile" && <ProfilePanel state={details} onDone={close} />}
              {open === "subscription" && <PlanPanel onLeave={close} />}
              {open === "theme" && <ThemeGrid large />}
              {open === "time" && <TimePanel />}
              {open === "alerts" && <AlertsPanel />}
              {open === "reminder-song" && <SongPanel />}
              {open === "install" && <InstallPanel install={install} />}
              {open === "data" && <DataPanel />}
              {open === "sign-out" && <SignOutPanel onStay={close} />}
              {open === "delete-account" && <DeletePanel onStay={close} onBusy={setBusy} />}
            </SettingsWindow>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="surface-card p-2">
      <h2 className="font-editorial px-3 pb-1 pt-3 text-xl text-[var(--text-primary)]">{title}</h2>
      {children}
    </section>
  );
}

/** One line of the list. It opens a window, or another page when it has an address. */
function Row({
  icon: Icon,
  color,
  title,
  value,
  href,
  onOpen,
}: {
  icon: typeof User;
  color: string;
  title: string;
  value: string;
  href?: string;
  onOpen?: () => void;
}) {
  const look =
    "flex min-h-[4.25rem] w-full items-center gap-3.5 rounded-[22px] px-3 text-left transition hover:bg-[var(--bg-hover)] active:scale-[0.985] active:bg-[var(--bg-hover)]";
  const inside = (
    <>
      <span
        className="petal-badge flex h-11 w-11 shrink-0 items-center justify-center text-[var(--text-primary)]"
        style={{ background: `color-mix(in srgb, var(${color}) 34%, transparent)` }}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold text-[var(--text-primary)]">{title}</span>
        <span className="block truncate text-sm text-[var(--text-secondary)]">{value}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-muted)]" />
    </>
  );
  return href ? (
    <Link href={href} className={look}>
      {inside}
    </Link>
  ) : (
    <button type="button" aria-haspopup="dialog" onClick={onOpen} className={look}>
      {inside}
    </button>
  );
}

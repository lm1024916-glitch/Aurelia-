"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, ExternalLink, Mail, Lock, Sparkles, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getNativeBridge } from "@/lib/wellbeing/nativeBridge";
import type { AppSettings } from "@/types/aurelia";

export function AuthClient({
  settings,
  initialMode = "login",
  nextPath = "/today",
  initialError = "",
  googleEnabled = false,
  envConfigured = true,
}: {
  settings: AppSettings;
  initialMode?: "login" | "signup";
  nextPath?: string;
  initialError?: string;
  googleEnabled?: boolean;
  envConfigured?: boolean;
}) {
  const router = useRouter();
  const supabase = useMemo(
    () => (envConfigured ? createClient() : null),
    [envConfigured]
  );

  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(initialError);
  const [successMsg, setSuccessMsg] = useState("");
  const [isEmbeddedWebView, setIsEmbeddedWebView] = useState(false);
  const [isNativeApp, setIsNativeApp] = useState(false);
  const [otpMode, setOtpMode] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const native = Boolean(getNativeBridge());
    setIsNativeApp(native);
    const ua = window.navigator.userAgent || "";
    const embedded =
      native ||
      /; wv\)|FBAN|FBAV|Instagram|Line\/|MicroMessenger|Twitter|Snapchat/i.test(
        ua
      );
    setIsEmbeddedWebView(embedded);
  }, []);

  const signupsBlocked =
    settings.waitlist_mode || !settings.feature_signups_enabled;

  const handleGoogleSignIn = async () => {
    setErrorMsg("");
    if (isEmbeddedWebView) {
      setErrorMsg(
        "Google Sign-In is restricted inside embedded Android/in-app browsers. Sign in with Email & Password below, or open this page in Chrome/Safari."
      );
      return;
    }
    if (!supabase) {
      setErrorMsg(
        "Supabase environment variables are not configured on this deployment yet."
      );
      return;
    }
    if (!googleEnabled) {
      setErrorMsg(
        "Google OAuth is not enabled in your Supabase project yet. Enable Google under Authentication → Providers in Supabase (and add http://localhost:3000/auth/callback to Redirect URLs), or sign in / create your account with Email & Password below."
      );
      return;
    }
    setGoogleLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          nextPath
        )}`,
      },
    });
    if (error) {
      setGoogleLoading(false);
      setErrorMsg(
        error.message ||
          "Google OAuth is not configured on Supabase yet. Please enable the Google provider in your Supabase Auth settings or sign in with email & password."
      );
    }
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    if (!supabase) {
      setErrorMsg(
        "Supabase environment variables are not configured on this deployment yet."
      );
      return;
    }
    if (!email.trim()) {
      setErrorMsg("Please enter your email address.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("waitlist_entries").insert({
      email: email.trim().toLowerCase(),
      full_name: fullName.trim(),
    });
    setLoading(false);
    if (error) {
      setErrorMsg(
        error.code === "23505"
          ? "You are already on our early-access waitlist."
          : error.message
      );
      return;
    }
    setSuccessMsg("You are on the waitlist. We will invite you shortly.");
    setEmail("");
    setFullName("");
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    if (!supabase) {
      setErrorMsg(
        "Supabase environment variables are not configured on this deployment yet."
      );
      return;
    }
    setLoading(true);

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      setLoading(false);
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      router.push(nextPath);
      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        data: {
          full_name: fullName.trim(),
        },
      },
    });

    setLoading(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    if (data.session) {
      router.push("/onboarding");
      router.refresh();
    } else {
      setSuccessMsg(
        "Verification link sent! Check your email inbox to activate your account."
      );
    }
  };

  const handleOtpAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    if (!supabase) {
      setErrorMsg(
        "Supabase environment variables are not configured on this deployment yet."
      );
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg("Enter your email address first.");
      return;
    }
    setLoading(true);
    if (!otpSent) {
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: !signupsBlocked,
        },
      });
      setLoading(false);
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setOtpSent(true);
      setSuccessMsg(
        "Sign-in code / link sent to your email. If your email shows a 6-digit code, enter it below (or open your login link in Chrome)."
      );
      return;
    }

    const { error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: otpCode.trim(),
      type: "email",
    });
    setLoading(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    router.push(nextPath);
    router.refresh();
  };

  return (
    <div className="flex min-h-dvh flex-col justify-between px-4 py-8 sm:px-8">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {settings.app_title}
        </Link>
      </div>

      <div className="mx-auto my-8 w-full max-w-md">
        <div className="surface-card p-6 sm:p-8">
          <div className="mb-6 text-center">
            <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <h1 className="font-editorial text-4xl text-[var(--text-primary)]">
              Welcome to {settings.app_title}
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Calm daily structure, visual clarity, and intentional focus.
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="mb-6 flex rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg("");
                setSuccessMsg("");
              }}
              className={`flex-1 rounded-xl py-2 font-semibold transition ${
                mode === "login"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErrorMsg("");
                setSuccessMsg("");
              }}
              className={`flex-1 rounded-xl py-2 font-semibold transition ${
                mode === "signup"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {signupsBlocked ? "Waitlist" : "Create Account"}
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 rounded-2xl border border-[#C44F44]/30 bg-[#C44F44]/10 px-4 py-3 text-xs font-medium text-[#C44F44]">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-2xl border border-[var(--accent-secondary)]/30 bg-[var(--accent-secondary)]/12 px-4 py-3 text-xs font-medium text-[var(--accent-secondary)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === "signup" && signupsBlocked ? (
            <form onSubmit={handleWaitlistSubmit} className="space-y-4">
              <p className="rounded-2xl bg-[var(--bg-subtle)]/70 p-3 text-xs text-[var(--text-secondary)]">
                New registrations are currently invite-only. Leave your email to
                join the waitlist.
              </p>

              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                Full Name
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                Email Address
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-[var(--accent-primary)] py-3 text-sm font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95 disabled:opacity-60"
              >
                {loading ? "Joining..." : "Request Early Access"}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Primary Google OAuth */}
              <button
                type="button"
                disabled={googleLoading}
                onClick={() => void handleGoogleSignIn()}
                className="flex w-full items-center justify-center gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)] shadow-xs transition hover:bg-[var(--bg-hover)] disabled:opacity-60"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {googleLoading
                  ? "Connecting to Google..."
                  : "Continue with Google"}
                {!googleEnabled && (
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                    Needs OAuth setup
                  </span>
                )}
              </button>

              {isEmbeddedWebView && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 px-3.5 py-2.5 text-[11px] text-[var(--text-secondary)]">
                  <span>
                    {isNativeApp
                      ? "Inside Aurelia Android App: sign in with Email & Password or an Email Code below."
                      : "In-app browsers restrict Google OAuth. Use Email below or:"}
                  </span>
                  {!isNativeApp && (
                    <button
                      type="button"
                      onClick={() => {
                        const url = window.location.href;
                        const isAndroid = /Android/i.test(
                          window.navigator.userAgent
                        );
                        if (isAndroid) {
                          window.location.href = `intent://${url.replace(
                            /^https?:\/\//i,
                            ""
                          )}#Intent;scheme=https;package=com.android.chrome;end`;
                        } else {
                          window.open(url, "_blank", "noopener,noreferrer");
                        }
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] underline"
                    >
                      <ExternalLink className="h-3 w-3" /> Open in Browser
                    </button>
                  )}
                </div>
              )}

              <div className="relative flex items-center justify-center text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                <span className="h-px flex-1 bg-[var(--border-hairline)]" />
                <span className="px-3">or with email</span>
                <span className="h-px flex-1 bg-[var(--border-hairline)]" />
              </div>

              {otpMode ? (
                <form onSubmit={handleOtpAuth} className="space-y-4">
                  <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                    Email Address
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>
                  </label>

                  {otpSent && (
                    <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                      6-Digit Email Code
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="123456"
                        className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm tracking-widest text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-2xl bg-[var(--accent-primary)] py-3 text-sm font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95 disabled:opacity-60"
                  >
                    {loading
                      ? "Please wait..."
                      : otpSent
                      ? "Verify Code & Sign In"
                      : "Send Email Sign-In Code"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOtpMode(false);
                      setOtpSent(false);
                      setOtpCode("");
                      setErrorMsg("");
                      setSuccessMsg("");
                    }}
                    className="w-full text-center text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Back to Email &amp; Password
                  </button>
                </form>
              ) : (
              <form onSubmit={handleEmailAuth} className="space-y-4">
                {mode === "signup" && (
                  <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                    Full Name
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Alex Mercer"
                        className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>
                  </label>
                )}

                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                  Email Address
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                  Password
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-2xl bg-[var(--accent-primary)] py-3 text-sm font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95 disabled:opacity-60"
                >
                  {loading
                    ? "Please wait..."
                    : mode === "login"
                    ? "Sign In"
                    : "Create Workspace"}
                </button>
              </form>
              )}
              {!otpMode && mode === "login" && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpMode(true);
                      setErrorMsg("");
                      setSuccessMsg("");
                    }}
                    className="font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
                  >
                    Use 6-Digit Email Code (No Password)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg("");
                      setSuccessMsg("");
                      if (!supabase) return;
                      const cleanEmail = email.trim();
                      if (!cleanEmail) {
                        setErrorMsg("Enter your email address above first to set or reset a password.");
                        return;
                      }
                      setLoading(true);
                      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
                        redirectTo: `${window.location.origin}/auth/callback?next=/settings`,
                      });
                      setLoading(false);
                      if (error) {
                        setErrorMsg(error.message);
                        return;
                      }
                      setSuccessMsg("Password setup/reset email sent! Check your inbox.");
                    }}
                    className="font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    Set / Forgot Password
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <footer className="space-y-1.5 text-center text-xs text-[var(--text-muted)]">
        <p>Need help? Contact {settings.support_email}</p>
        <div className="flex justify-center gap-4">
          <Link href="/privacy" className="underline hover:text-[var(--text-primary)]">
            Privacy Policy
          </Link>
          <Link href="/terms" className="underline hover:text-[var(--text-primary)]">
            Terms
          </Link>
          <Link href="/delete-account" className="underline hover:text-[var(--text-primary)]">
            Delete Account
          </Link>
        </div>
      </footer>
    </div>
  );
}

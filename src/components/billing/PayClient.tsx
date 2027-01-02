"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { ArrowLeft, Check, CircleAlert, CreditCard, RefreshCw, Smartphone } from "lucide-react";
import { BlockingNote, PlanPrice } from "@/components/billing/ProPlanCards";
import { LivingScene } from "@/components/scenery/LivingScene";
import { CYCLES, PRO_PRICES, type BillingCycle } from "@/lib/pricing";
import { getNativeBridge } from "@/lib/wellbeing/nativeBridge";

interface Paid {
  razorpay_payment_id: string;
  razorpay_signature: string;
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (
        event: "payment.failed",
        handler: (failed: { error?: { description?: string } }) => void
      ) => void;
    };
  }
}

type Stage = "choose" | "opening" | "paying" | "checking" | "waiting" | "done";
type Method = "upi" | "card";

const post = async (path: string, body?: unknown) => {
  const res = await fetch(`/api/billing/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
};

const BUTTON =
  "flex min-h-14 w-full items-center justify-center gap-2 rounded-full px-6 text-base font-bold disabled:opacity-60";
const BIG_BUTTON = `btn-bloom ${BUTTON} bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]`;
const PLAIN_BUTTON = `${BUTTON} border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]`;

export function PayClient({
  firstChoice,
  appTitle,
  supportEmail,
  email,
  teen,
  hasPro,
  open,
  test,
}: {
  firstChoice: BillingCycle;
  appTitle: string;
  supportEmail: string;
  email: string;
  teen: boolean;
  hasPro: boolean;
  open: boolean;
  test: boolean;
}) {
  const [cycle, setCycle] = useState(firstChoice);
  const [stage, setStage] = useState<Stage>(hasPro ? "done" : "choose");
  const [message, setMessage] = useState("");
  const [parentAgrees, setParentAgrees] = useState(false);
  const [razorpay, setRazorpay] = useState<"loading" | "ready" | "failed">("loading");
  const [here, setHere] = useState<"checking" | "web" | "android">("checking");

  useEffect(() => {
    // After logging in, the app opens this page without loading it fresh. The browser
    // then still follows the stricter rules of the page before and blocks Razorpay.
    const [loaded] = performance.getEntriesByType("navigation");
    if (loaded && new URL(loaded.name).pathname !== "/pay") window.location.reload();
    else setHere(getNativeBridge() ? "android" : "web");
  }, []);

  /** Asks our server, which asks Razorpay. Pro usually starts within seconds. */
  const confirm = async (paid?: Paid, failure = "") => {
    setStage("checking");
    setMessage("");
    const proof = paid && {
      paymentId: paid.razorpay_payment_id,
      signature: paid.razorpay_signature,
    };
    for (let tries = paid ? 8 : 1; tries > 0; tries--) {
      const { ok, data } = await post("restore", proof).catch(() => ({
        ok: false,
        data: { error: "There is no internet connection. Please try again." },
      }));
      if (ok && data.status === "active") return setStage("done");
      if (tries > 1) await new Promise((go) => setTimeout(go, 2000));
      else if (!ok && data.error) setMessage(data.error);
      else if (!paid && data.status === "created") {
        setMessage(failure);
        return setStage("choose");
      }
    }
    setStage("waiting");
  };

  const pay = async (method: Method) => {
    setStage("opening");
    setMessage("");
    try {
      const { ok, data } = await post("checkout", { billingCycle: cycle, parentAgrees });
      if (data.alreadyPro) return setStage("done");
      if (data.waiting) return setStage("waiting");
      if (!ok || !window.Razorpay) {
        setMessage(data.error ?? "The payment could not be opened. Nothing was charged.");
        return setStage("choose");
      }
      const color = getComputedStyle(document.documentElement)
        .getPropertyValue("--accent-primary")
        .trim();
      let failure = "";
      const checkout = new window.Razorpay({
        key: data.keyId,
        subscription_id: data.subscriptionId,
        name: `${appTitle} Pro`,
        description: `${PRO_PRICES[cycle].price} a ${PRO_PRICES[cycle].per}, renews by itself`,
        // Opens on this one. Every other way to pay is one step back.
        prefill: { ...data.prefill, method },
        theme: { color },
        handler: (paid: Paid) => void confirm(paid),
        modal: {
          // Someone may close the window after paying, so this looks before it answers.
          ondismiss: () => void confirm(undefined, failure),
        },
      });
      // Razorpay tells why in its own window and lets people try again there. This is
      // for those who close it instead.
      checkout.on("payment.failed", ({ error }) => {
        failure = `The payment didn't go through. ${error?.description ?? ""} You can try again.`;
      });
      setStage("paying");
      checkout.open();
    } catch {
      setMessage("There is no internet connection. Nothing was charged.");
      setStage("choose");
    }
  };

  const { price, per } = PRO_PRICES[cycle];
  const busy = stage === "opening" || stage === "paying" || stage === "checking";
  const blocked = !open || busy || razorpay !== "ready" || (teen && !parentAgrees);

  return (
    <main className="relative isolate min-h-dvh">
      {here === "web" && open && (
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          onReady={() => setRazorpay("ready")}
          onError={() => setRazorpay("failed")}
        />
      )}
      <div className="absolute inset-x-0 top-0 -z-10 h-72 overflow-hidden">
        <LivingScene height="11rem" prop="balloon" />
      </div>
      <div className="mx-auto max-w-2xl px-5 pb-16 pt-5 sm:px-8">
        <Link
          href="/today"
          className="mb-24 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to {appTitle}
        </Link>

        <div className="surface-card space-y-6 p-6 sm:p-8">
          {test && open && (
            <p className="rounded-2xl bg-[var(--accent-soft)] p-4 text-sm font-semibold text-[var(--accent-primary)]">
              Test mode: no real money moves, and only you can open this page.
            </p>
          )}

          {stage === "done" ? (
            <Finished
              title="Pro is on"
              text={`Your own assistant, Digital Wellbeing and every theme are ready in ${appTitle}.`}
            >
              {/* A plain link, so the app starts fresh and knows about Pro. */}
              <a href="/today" className={BIG_BUTTON}>
                Open {appTitle}
              </a>
            </Finished>
          ) : stage === "waiting" ? (
            <Finished
              title="Your payment is being confirmed"
              text={`Your bank can need a few minutes. Pro turns on by itself, so please don't pay again. Is it still off after an hour? Write to ${supportEmail}.`}
            >
              {message && <Notice>{message}</Notice>}
              <button type="button" onClick={() => void confirm()} className={BIG_BUTTON}>
                Check again
              </button>
            </Finished>
          ) : here === "android" ? (
            <Finished
              title="Pro can't be bought in the Android app"
              text="If your account already has Pro, open Settings, then Subscription, and press Restore Purchases."
            />
          ) : (
            <>
              <h1 className="font-editorial text-4xl leading-tight text-[var(--text-primary)]">
                {open ? "Choose how you pay" : `${appTitle} Pro`}
              </h1>

              {!open && (
                <p
                  role="status"
                  className="flex items-start gap-2.5 rounded-2xl bg-[var(--accent-soft)] p-4 text-[15px] leading-relaxed text-[var(--text-primary)]"
                >
                  <CircleAlert className="mt-1 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                  <span>
                    <strong>Pro can&apos;t be bought yet.</strong> We are still setting up
                    payments, so nothing is charged. These are the plans you can choose from
                    soon. Everything free stays free.
                  </span>
                </p>
              )}

              <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
                <legend className="sr-only">Billed monthly or billed yearly</legend>
                {CYCLES.map((option) => (
                  <label
                    key={option}
                    className={`relative block cursor-pointer rounded-3xl border-2 p-5 pr-12 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent-primary)] ${
                      cycle === option
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="plan"
                      checked={cycle === option}
                      onChange={() => setCycle(option)}
                      className="absolute right-5 top-6 h-5 w-5 accent-[var(--accent-primary)]"
                    />
                    <PlanPrice cycle={option} />
                  </label>
                ))}
              </fieldset>

              <p className="text-[15px] leading-relaxed text-[var(--text-secondary)]">
                You pay{" "}
                <strong className="text-[var(--text-primary)]">
                  {price} {open ? "today" : "when you start"}
                </strong>
                , and{" "}
                {price} again every {per} until you cancel. You can cancel at any time in
                Settings, and Pro stays on for the time you paid for.
              </p>
              <BlockingNote app={appTitle} />

              {teen && open && (
                <label className="flex items-start gap-3 rounded-2xl bg-[var(--bg-subtle)] p-4 text-[15px] leading-relaxed text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={parentAgrees}
                    onChange={(e) => setParentAgrees(e.target.checked)}
                    className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--accent-primary)]"
                  />
                  My parent or guardian agrees to this payment and is paying for it.
                </label>
              )}

              {razorpay === "failed" && (
                <Notice>
                  Razorpay could not be loaded. Turn off any ad blocker for this page, then{" "}
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="font-bold underline"
                  >
                    load it again
                  </button>
                  .
                </Notice>
              )}
              {message && <Notice>{message}</Notice>}

              <div className="space-y-3">
                {busy ? (
                  <button type="button" disabled className={BIG_BUTTON}>
                    <RefreshCw className="h-5 w-5 animate-spin motion-reduce:animate-none" />
                    {stage === "checking" ? "Checking your payment..." : "Opening Razorpay..."}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void pay("upi")}
                      disabled={blocked || test}
                      aria-describedby="upi-help"
                      className={test ? PLAIN_BUTTON : BIG_BUTTON}
                    >
                      <Smartphone className="h-5 w-5" /> Pay {price} with UPI
                    </button>
                    <p
                      id="upi-help"
                      className="pb-2 text-center text-sm leading-relaxed text-[var(--text-secondary)]"
                    >
                      {test
                        ? "Razorpay's test mode has no UPI apps or QR code. They work with your real key, so test with a card."
                        : "On a phone, choose your UPI app and approve it there. On a computer, scan the QR code with your UPI app."}
                    </p>
                    <button
                      type="button"
                      onClick={() => void pay("card")}
                      disabled={blocked}
                      className={test ? BIG_BUTTON : PLAIN_BUTTON}
                    >
                      <CreditCard className="h-5 w-5" /> Pay {price} with a card
                    </button>
                  </>
                )}
                <p className="pt-2 text-center text-sm leading-relaxed text-[var(--text-secondary)]">
                  For {email}. Razorpay takes the payment, so we never see your card or bank
                  details. See the{" "}
                  <Link href="/terms#billing" className="font-semibold underline">
                    Terms
                  </Link>
                  ,{" "}
                  <Link href="/refunds" className="font-semibold underline">
                    refunds
                  </Link>{" "}
                  and{" "}
                  <Link href="/contact" className="font-semibold underline">
                    contact and complaints
                  </Link>
                  .
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

function Finished({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div role="status" className="space-y-5">
      <h1 className="font-editorial flex items-start gap-3 text-4xl leading-tight text-[var(--text-primary)]">
        {title === "Pro is on" && (
          <Check className="mt-1.5 h-8 w-8 shrink-0 text-[var(--accent-primary)]" />
        )}
        {title}
      </h1>
      <p className="text-[15px] leading-relaxed text-[var(--text-secondary)]">{text}</p>
      {children}
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2.5 rounded-2xl bg-[var(--bg-subtle)] p-4 text-sm leading-relaxed text-[var(--text-primary)]"
    >
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
      <span>{children}</span>
    </p>
  );
}

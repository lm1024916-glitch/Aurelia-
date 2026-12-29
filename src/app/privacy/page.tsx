import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { getPublicSettings } from "@/lib/auth";
import { getLegalOperator } from "@/lib/legal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Privacy Policy" };

export default async function PrivacyPolicyPage() {
  const settings = await getPublicSettings();
  const app = settings.app_title;
  const operator = getLegalOperator();
  const email = <a href={`mailto:${settings.support_email}`}>{settings.support_email}</a>;

  return (
    <LegalPage
      title={`${app} Privacy Policy`}
      appTitle={app}
      intro={
        <p>
          We keep what {app} needs to work. We don&apos;t show ads, we don&apos;t sell
          your information, and we don&apos;t follow you around other websites.
        </p>
      }
    >
      <LegalSection title="1. Who is responsible">
        <p>
          {operator.name
            ? `${app} is run by ${operator.name}${operator.address ? `, ${operator.address}` : ""}.`
            : `${app} is run by the owner of this website.`}{" "}
          In this policy, &quot;we&quot; means them. For any question or complaint
          about your information, write to {email}.
        </p>
      </LegalSection>

      <LegalSection title="2. What we collect and why">
        <ul>
          <li>
            <strong>Your account.</strong> Name, email, password (stored only in
            scrambled form) or Google sign-in with your profile picture, settings, and
            when you were last active. We need these to give you an account.
          </li>
          <li>
            <strong>Your age and agreement.</strong> Whether you are 18 or older,
            13 to 17, or under 13, the age you write in your profile, and when you
            accepted the Terms. We need these to follow the law and protect young people.
          </li>
          <li>
            <strong>Contact details you add to your profile.</strong> An email for
            updates, a phone number and an address. The phone number is for login codes
            by text message, which we don&apos;t send yet. The phone number and address
            are optional, and you can change or remove them at any time. We send news by
            email only to adults who switch it on.
          </li>
          <li>
            <strong>What you write.</strong> Tasks, notes, goals, habits, not-to-do
            rules, and daily check-ins with your mood, your intention and your evening line.
            We store them to show them to you.
          </li>
          <li>
            <strong>Water, sleep and movement.</strong> How many glasses of water and
            steps you count, how long you say you slept, and workouts you log, only if
            you choose to record them. We use them only to show you your own day and
            week.
          </li>
          <li>
            <strong>Your year.</strong> The word you choose, your vision board, and the
            name, goal and amount of your savings jar. The jar only counts. It is never
            linked to a bank or to real money. Our team cannot open these in the app.
          </li>
          <li>
            <strong>Digital Wellbeing.</strong> Blocking rules, app limits, focus
            sessions, and the usage minutes recorded in the app.
          </li>
          <li>
            <strong>Sign-up answers.</strong> What you do, what you study and how you
            found us, if you choose to say. We use them to understand who uses {app} and
            to improve it.
          </li>
          <li>
            <strong>Support.</strong> Messages you send to our team, questions about the app
            that you ask an assistant, and reports made from them.
          </li>
          <li>
            <strong>Payments.</strong> If you buy Pro, Razorpay takes the payment. We give
            it your name and email address, or neither if you are under 18, and it asks for
            what the payment needs, such as a phone number and card or UPI details. We
            never see those. We store Razorpay&apos;s subscription number and your plan
            dates. Razorpay&apos;s program loads only on the payment page.
            We never see your full card number.
          </li>
          <li>
            <strong>Waitlist.</strong> Name and email, if you join it, so we can invite
            you.
          </li>
          <li>
            <strong>Technical records.</strong> Our hosting companies briefly log things
            like IP address, browser type and errors, for security and to fix problems.
          </li>
        </ul>
        <p>
          Where the law asks for a legal reason, ours are: providing the service you
          asked for, your consent (or your parent&apos;s) for optional answers and for
          under-18s, our interest in keeping {app} safe and working, and legal duties
          such as payment records.
        </p>
      </LegalSection>

      <LegalSection title="3. Android permissions and the browser extension">
        <p>
          On Android, Usage Access, Display Over Other Apps and the optional
          Distraction Shield accessibility service work only after you turn them on.
          They check which app is open, and whether a short-video feed you chose to block
          is showing. This happens on your device.{" "}
          <strong>
            We don&apos;t read, record or send your messages, passwords, typing, photos or
            screen contents from any app.
          </strong>
        </p>
        <p>
          The browser extension keeps your blocking rules in your browser and checks the
          page address to block the feeds you chose. It does not send us the pages you
          visit.
        </p>
      </LegalSection>

      <LegalSection title="4. Who else handles your information">
        <p>These companies process it for us, only to provide their service:</p>
        <ul>
          <li>
            <strong>Supabase</strong> stores the database and handles logins.
          </li>
          <li>
            {/* Fly.io sets FLY_APP_NAME on its machines, so each copy names its own host. */}
            <strong>{process.env.FLY_APP_NAME ? "Fly.io" : "Vercel"}</strong> hosts the
            website.
          </li>
          <li>
            <strong>Razorpay</strong>, in India, handles payments.
          </li>
          <li>
            <strong>Google</strong> handles sign-in, if you choose Google.
          </li>
          <li>
            <strong>hCaptcha</strong>, in the United States, checks that a person, not a
            robot, is signing in by email. It sees technical details, such as your IP
            address and browser, and how you move the mouse, scroll and press keys on the
            sign-in page. It doesn&apos;t load if you use Google.
          </li>
          <li>
            <strong>Our email provider</strong> delivers messages to you, to parents and
            to our support inbox.
          </li>
        </ul>
        <p>
          They may process information in other countries, including the United States.
          We share information with others only if the law requires it, to protect
          someone&apos;s safety, or if {app} moves to a new owner, who must respect this
          policy.
        </p>
      </LegalSection>

      <LegalSection id="children" title="5. Children and teenagers">
        <p>
          You must be at least 13 to use {app}. If you are under 18, or under the age of
          adulthood where you live, a parent or guardian must agree first. Until they do,
          the account is locked, and we keep only the sign-up details and the
          parent&apos;s email.
        </p>
        <p>
          We email the parent a private link. When they approve, we store their name,
          relationship and the date. They can use the link in their confirmation email to
          withdraw permission or delete the account, and they can ask us for a copy of
          their child&apos;s information. We don&apos;t show ads to
          anyone.
        </p>
        <p>
          If you think a child under 13 has an account, write to {email} and we will
          delete it.
        </p>
      </LegalSection>

      <LegalSection id="assistants" title="6. The assistants">
        <p>
          {app} has two assistants. The support assistant explains the app and is free.
          The main assistant is part of Pro and can plan your day and change your tasks,
          habits, goals and check-in when you tell it to. Both are automatic programs,
          not people, and they can be wrong. They run inside {app}, and your chat is not
          sent to an outside AI company. They make no decisions about your account, and
          you can always write to a person instead.
        </p>
        <p>
          Your messages are read on your own device first. What you tell the main
          assistant about your day is not saved, only the change to your tasks. Questions
          about the app, to either assistant, are saved as a support chat. Our team can
          read those chats to help you and to teach the assistants better answers. When
          they can&apos;t solve a problem, they send our team a report.
        </p>
        <p>
          You can also talk to them. Your browser asks before it uses the microphone. The
          browser itself turns your voice into text and reads the answers aloud. Some
          browsers and voices do that on your device. Others send the sound, or the
          answer that is read aloud, to their maker, such as Google, Microsoft or Apple,
          under that company&apos;s privacy rules. An answer can name your tasks. In the
          voice settings, voices that work this way say &quot;needs internet&quot;, and
          you can choose another voice or turn reading aloud off. We never receive or
          store the sound. You can type instead at any time.
        </p>
      </LegalSection>

      <LegalSection title="7. Cookies and storage on your device">
        <p>
          We use only what {app} needs: cookies that keep you logged in, and browser
          storage for things like a reminder song you upload, focus locks and pages kept
          ready to open. We use no advertising or tracking cookies.
        </p>
      </LegalSection>

      <LegalSection title="8. How long we keep it, and how we protect it">
        <p>
          We keep your information while you have an account. When you delete the account,
          it is removed from our database right away. Copies in backups, provider logs and
          sent emails can remain for a limited time. Razorpay keeps payment records as long
          as tax and payment laws require.
        </p>
        <p>
          Connections are encrypted, and database rules keep each account&apos;s
          information apart. The app&apos;s administrator can open account and support
          information when needed to run {app}. No system is perfectly safe. If a breach
          affects you, we will tell you and the authorities as the law requires.
        </p>
      </LegalSection>

      <LegalSection id="delete-account" title="9. Your choices and rights">
        <ul>
          <li>
            <strong>Get a copy.</strong> Download your data for free in{" "}
            <Link href="/settings?open=data">Settings</Link>.
          </li>
          <li>
            <strong>Delete.</strong> Use{" "}
            <Link href="/settings?open=delete-account">Settings, Delete account</Link>, or read
            the <Link href="/delete-account">deletion guide</Link>.
          </li>
          <li>
            <strong>Correct, limit or object, or withdraw consent.</strong> Change it in
            the app, or write to {email}. Withdrawing consent does not affect what
            happened before.
          </li>
          <li>
            <strong>Complain.</strong> Please tell us first so we can fix it. You can also
            complain to the data protection authority where you live.
          </li>
        </ul>
        <p>
          We may need to check that a request comes from you. We don&apos;t charge for
          requests or treat you differently for making one.
        </p>
      </LegalSection>

      <LegalSection title="10. Changes">
        <p>
          If we change this policy, we update the date above. If the change is important,
          we tell you in the app or by email before it applies.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

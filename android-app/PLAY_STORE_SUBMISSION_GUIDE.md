# Publishing Aurelia to Google Play Store (`app.aurelia.shield`)

Your Android project under `android-app/` builds a Play-Console-compliant Android App Bundle (`.aab`) cleanly separated from sideloading risks. Because publishing an app on Google Play requires developer identity verification, signing ownership, and policy declarations, follow these exact steps to go live:

---

## Step 1 — Create Your Google Play Console Account
1. Register at **Google Play Console** (`https://play.google.com/console`) (\$25 one-time fee).
2. Complete Google's developer identity verification. *(Note: New personal accounts require running a 14-day closed test with 12 opted-in testers before Production rollout; Organization accounts with D-U-N-S skip the 12-tester wait.)*

---

## Step 2 — Generate Your Private Release Keystore & Build Signed `.aab`
Never commit a `.jks` signing key to a public repository. Keep it private:

### Option A: Build via GitHub Actions (No Local Android Studio Needed)
1. Install JDK 17 (`winget install EclipseAdoptium.Temurin.17.JDK`) or open Android Studio, then run:
   ```powershell
   cd d:\aurelia\android-app
   .\generate-play-keystore.ps1
   ```
   *(Or generate inside Android Studio -> **Build -> Generate Signed App Bundle**.)*
2. Add these 4 **Repository Secrets** on GitHub (`Settings -> Secrets and variables -> Actions`):
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS` (`aurelia-upload`)
   - `ANDROID_KEY_PASSWORD`
   *(Delete `aurelia-upload-key.base64.txt` locally afterward and back up `aurelia-upload-key.jks` securely.)*
3. Go to **GitHub Actions -> Build Signed Aurelia Android Release (Play Console) -> Run workflow**.
4. Download the generated **`.aab`** (`Aurelia-Android-Play-Bundle` artifact).

---

## Step 3 — Store Listing & Mandatory Policy Declarations in Play Console

1. **Store Listing Assets:**
   - **App Icon (512x512 PNG):** Included at `android-app/play-store-assets/icon-512.png`.
   - Upload at least 2 phone screenshots of Aurelia + 1 Feature Graphic (`1024x500 PNG`).
2. **Privacy Policy & Account Deletion URLs (Live & Ready):**
   - **Privacy Policy URL:** `https://aurelia-planner.fly.dev/privacy`
   - **Terms of Service URL:** `https://aurelia-planner.fly.dev/terms`
   - **Account & Data Deletion URL:** `https://aurelia-planner.fly.dev/delete-account`
     *(Self-service account deletion is live inside the app under `Settings -> Delete Account` via `DELETE /api/account`.)*
3. **App Access (For Google Play Reviewers):**
   - Create a reviewer demo account (with Pro access enabled in your Admin Console) and enter its Email & Password under **Policy -> App content -> App access** so Play reviewers can log in inside the app without hitting Google OAuth in WebView.
4. **Permissions Declarations (Crucial for Approval!):**
   - **Accessibility API (`ShieldAccessibilityService`):**
     - Declare under **App content -> Accessibility** (or Permissions Declaration Form).
     - Explain clearly: Aurelia is a Digital Wellbeing focus tool that lets users opt into pausing short-form feeds (Instagram Reels, YouTube Shorts) or distracting apps they select. Point reviewers to the in-app **Prominent Disclosure dialog** (`PermissionsActivity` / `PermissionHelper`) and link a short unlisted YouTube demo video showing the disclosure screen -> Android Settings toggle -> pausing Instagram Reels.
     - State truthfully that `isAccessibilityTool` is NOT declared, and **no messages, passwords, or keystrokes are read or transmitted**.
   - **Foreground Service (`specialUse` - `ShieldMonitorService`):**
     - Declare justification: Displays a persistent focus countdown notification (`~Xm left`) while monitoring foreground app usage (`UsageStatsManager`) solely for user-locked distraction apps.
   - **Usage Access (`PACKAGE_USAGE_STATS`) & Overlay (`SYSTEM_ALERT_WINDOW`):**
     - Declared transparently in `PermissionsActivity` and Privacy Policy.
5. **Digital Asset Links (Optional after upload):**
   - Once Play Console -> **App integrity** shows your **App signing key certificate SHA-256**, add `ANDROID_APP_SHA256_CERT_FINGERPRINTS` to the Secrets page of `aurelia-planner` at Fly.io so `https://aurelia-planner.fly.dev/.well-known/assetlinks.json` activates automatically.

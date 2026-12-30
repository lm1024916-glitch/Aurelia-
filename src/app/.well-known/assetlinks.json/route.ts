import { NextResponse } from "next/server";

/**
 * Digital Asset Links for Google Play Store Android App (`app.aurelia.shield`).
 * Populate `ANDROID_APP_SHA256_CERT_FINGERPRINTS` (comma-separated) at the host once
 * Google Play Console generates your App Signing SHA-256 fingerprint.
 */
export async function GET() {
  const raw = process.env.ANDROID_APP_SHA256_CERT_FINGERPRINTS?.trim() || "";
  const fingerprints = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[A-Fa-f0-9:]{95}$/.test(s));

  if (fingerprints.length === 0) {
    return NextResponse.json([], {
      headers: { "Cache-Control": "public, max-age=300" },
    });
  }

  return NextResponse.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "app.aurelia.shield",
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ],
    {
      headers: { "Cache-Control": "public, max-age=3600" },
    }
  );
}

import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { isProAccount } from "@/lib/plans";

/**
 * Authoritatively checks the signed-in user's current plan tier from Supabase
 * and returns updated entitlement status so Pro unlocks immediately without restart.
 */
export async function POST() {
  try {
    const ctx = await getServerAppContext();
    if (!ctx.userId || !ctx.profile) {
      return NextResponse.json(
        { error: "Please sign in to restore or verify your subscription." },
        { status: 401 }
      );
    }
    if (ctx.profile.status === "suspended") {
      return NextResponse.json(
        { error: "This account is suspended." },
        { status: 403 }
      );
    }

    const isPro = isProAccount(ctx.profile, ctx.isSuperAdmin);
    return NextResponse.json({
      restored: isPro,
      plan: ctx.profile.plan,
      role: ctx.profile.role,
      status: ctx.profile.status,
      isPro,
      profile: ctx.profile,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to verify subscription status right now.",
      },
      { status: 500 }
    );
  }
}

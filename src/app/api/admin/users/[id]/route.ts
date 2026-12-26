import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { cancelSubscriptionsBeforeAccountDeletion } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

interface PatchPayload {
  status?: "active" | "suspended";
  plan?: "free" | "pro";
  role?: "USER" | "SUPER_ADMIN";
  /** Clears a mistaken answer, so the account is asked its age again. */
  reset_age?: boolean;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as PatchPayload | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const updates: Database["public"]["Tables"]["users"]["Update"] = {};
  if (body.status === "active" || body.status === "suspended") {
    updates.status = body.status;
  }
  if (body.plan === "free" || body.plan === "pro") {
    updates.plan = body.plan;
  }
  if (body.role === "USER" || body.role === "SUPER_ADMIN") {
    updates.role = body.role;
  }

  if (body.reset_age === true) {
    updates.age_group = null;
    updates.age_confirmed_at = null;
    updates.parent_consent_status = "not_needed";
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid fields provided" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data: targetUser, error: fetchError } = await supabase
    .from("users")
    .select("id, email, role")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const envAdmin = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const isPermanentAdmin =
    id === ctx.userId ||
    (envAdmin && targetUser.email.toLowerCase() === envAdmin);

  if (
    isPermanentAdmin &&
    (updates.status === "suspended" || updates.role === "USER")
  ) {
    return NextResponse.json(
      { error: "Cannot suspend or demote the permanent SUPER_ADMIN account." },
      { status: 400 }
    );
  }

  const { data: updated, error } = await supabase
    .from("users")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Optional Supabase Auth ban/unban when SUPABASE_SECRET_KEY is configured
  const adminClient = createAdminClient();
  if (adminClient && body.reset_age === true) {
    await adminClient.from("parental_consents").delete().eq("user_id", id);
  }
  if (adminClient && updates.status) {
    await adminClient.auth.admin.updateUserById(id, {
      ban_duration: updates.status === "suspended" ? "876000h" : "none",
    });
    if (updates.status === "suspended") {
      await adminClient.auth.admin.signOut(id, "global").catch(() => null);
    }
  }

  return NextResponse.json({ user: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  if (id === ctx.userId) {
    return NextResponse.json(
      { error: "Cannot delete your own active SUPER_ADMIN account." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data: targetUser } = await supabase
    .from("users")
    .select(
      "id, email, stripe_customer_id, stripe_subscription_id, stripe_subscription_status"
    )
    .eq("id", id)
    .maybeSingle();

  if (!targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const envAdmin = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  if (envAdmin && targetUser.email.toLowerCase() === envAdmin) {
    return NextResponse.json(
      { error: "Cannot delete the permanent SUPER_ADMIN account." },
      { status: 400 }
    );
  }

  try {
    await cancelSubscriptionsBeforeAccountDeletion(targetUser);
  } catch (err) {
    console.error("Subscription cancellation before user removal failed:", err);
    return NextResponse.json(
      {
        error:
          "Could not cancel this user's Stripe subscription, so the account was not deleted.",
      },
      { status: 502 }
    );
  }

  const adminClient = createAdminClient();
  if (adminClient) {
    await adminClient.auth.admin.signOut(id, "global").catch(() => null);
    const { error: authDeleteErr } = await adminClient.auth.admin.deleteUser(id);
    if (authDeleteErr) {
      return NextResponse.json(
        { error: authDeleteErr.message },
        { status: 400 }
      );
    }
    return NextResponse.json({ deleted: true, id });
  }

  // Fallback uses RLS + trg_users_cleanup_auth trigger in Postgres
  const { error } = await supabase.from("users").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ deleted: true, id });
}

import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function DELETE(request: Request) {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ctx.isSuperAdmin) {
    return NextResponse.json(
      { error: "The permanent SUPER_ADMIN account cannot be self-deleted." },
      { status: 400 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    confirm?: string;
  } | null;
  if (body?.confirm !== "DELETE") {
    return NextResponse.json(
      { error: "Confirmation text DELETE is required." },
      { status: 400 }
    );
  }

  const adminClient = createAdminClient();
  const supabase = await createClient();

  if (adminClient) {
    await adminClient.auth.admin.signOut(ctx.userId, "global").catch(() => null);
    const { error } = await adminClient.auth.admin.deleteUser(ctx.userId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ deleted: true });
  }

  const { error: rpcError } = await supabase.rpc("delete_my_account");
  if (rpcError) {
    return NextResponse.json({ error: rpcError.message }, { status: 400 });
  }

  await supabase.auth.signOut().catch(() => null);
  return NextResponse.json({ deleted: true });
}

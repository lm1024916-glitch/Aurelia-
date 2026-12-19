import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const entryId = Number(id);
  if (!Number.isInteger(entryId) || entryId <= 0) {
    return NextResponse.json({ error: "Invalid waitlist ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("waitlist_entries")
    .delete()
    .eq("id", entryId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ deleted: true, id: entryId });
}

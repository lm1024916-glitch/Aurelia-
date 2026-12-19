import React from "react";
import { redirect } from "next/navigation";
import { getServerAppContext } from "@/lib/auth";
import { AdminConsoleClient } from "@/components/admin/AdminConsoleClient";

export default async function AdminPage() {
  const ctx = await getServerAppContext();

  if (!ctx.userId || !ctx.isSuperAdmin) {
    redirect("/today");
  }

  return <AdminConsoleClient />;
}

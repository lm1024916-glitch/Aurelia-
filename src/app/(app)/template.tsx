import React from "react";

/** Next.js mounts a fresh template for every page, which restarts the entrance. */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}

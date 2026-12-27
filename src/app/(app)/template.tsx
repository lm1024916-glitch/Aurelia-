"use client";

import React, { useEffect, useState } from "react";

let opened = false;

/**
 * Next.js mounts a fresh template for every page, which restarts the entrance.
 * The very first page has none: a phone is busiest while the app opens, and a
 * fade would leave the page pale and half visible until it has caught up.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  const [enter] = useState(() => opened);
  useEffect(() => {
    opened = true;
  }, []);
  return <div className={enter ? "page-enter" : undefined}>{children}</div>;
}

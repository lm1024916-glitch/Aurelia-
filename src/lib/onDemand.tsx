"use client";

import React, { useEffect, useState } from "react";

/**
 * A window whose code is fetched only when it is first needed, or quietly once
 * the app has settled. It stays mounted after that, so it can close gracefully.
 */
export function onDemand<P extends object>(load: () => Promise<React.ComponentType<P>>) {
  let ready: Promise<React.ComponentType<P>> | undefined;
  const get = () =>
    (ready ??= load().catch((error) => {
      // Offline for a moment? Try again the next time it is opened.
      ready = undefined;
      throw error;
    }));

  return function OnDemand({ when, ...props }: { when: boolean } & P) {
    const [Window, setWindow] = useState<React.ComponentType<P> | null>(null);
    const [wanted, setWanted] = useState(when);
    if (when && !wanted) setWanted(true);

    useEffect(() => {
      if (Window || !when) return;
      let gone = false;
      get().then((made) => !gone && setWindow(() => made), () => {});
      return () => {
        gone = true;
      };
    }, [Window, when]);
    useEffect(() => {
      const timer = setTimeout(() => get().catch(() => {}), 6000);
      return () => clearTimeout(timer);
    }, []);

    return Window && wanted ? <Window {...(props as unknown as P)} /> : null;
  };
}

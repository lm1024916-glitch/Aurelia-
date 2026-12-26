import React from "react";
import { LivingScene, type SceneProp } from "@/components/scenery/LivingScene";

/** Page header painted on its own landscape. `prop` gives each page a landmark. */
export function SceneHeader({
  label,
  title,
  description,
  prop = "none",
  children,
}: {
  label: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  prop?: SceneProp;
  children?: React.ReactNode;
}) {
  return (
    <section className="surface-card overflow-hidden">
      <div className="relative isolate px-5 pb-36 pt-6 sm:px-8 sm:pt-8">
        <LivingScene prop={prop} className="-z-10" height="11rem" />
        <p className="eyebrow text-[var(--text-primary)]">{label}</p>
        <h1 className="font-editorial scene-title mt-2 max-w-xl text-4xl leading-[1.08] text-[var(--text-primary)] sm:text-5xl">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-md text-[15px] font-medium leading-relaxed text-[var(--text-primary)]">
            {description}
          </p>
        )}
      </div>
      {children && (
        <div className="px-5 py-4 sm:px-8">
          <div className="flex flex-wrap items-center gap-3">{children}</div>
        </div>
      )}
    </section>
  );
}

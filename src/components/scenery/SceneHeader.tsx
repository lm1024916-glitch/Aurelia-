import React from "react";
import { LivingScene, type SceneProp } from "@/components/scenery/LivingScene";

/**
 * Page header standing in a landscape that fills the whole top of the window,
 * behind the glass menus too. `prop` gives each page a landmark.
 */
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
    <section className="world-head">
      <LivingScene prop={prop} className="world -z-10" height="15rem" />
      <div className={`world-words px-2 pt-2 sm:px-3 ${children ? "pb-24 sm:pb-28" : "pb-32"}`}>
        <p className="eyebrow text-[var(--text-primary)]">{label}</p>
        <h1 className="font-editorial mt-2 max-w-xl text-4xl leading-[1.08] text-[var(--text-primary)] sm:text-5xl">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-md text-[15px] font-medium leading-relaxed text-[var(--text-primary)]">
            {description}
          </p>
        )}
      </div>
      {children && (
        <div className="frost flex flex-wrap items-center gap-3 rounded-[26px] px-4 py-3.5 sm:px-5">
          {children}
        </div>
      )}
    </section>
  );
}

import { LivingScene } from "@/components/scenery/LivingScene";

/** Shown at once if a page is not ready yet, in the shape every page has. */
export default function AppLoading() {
  return (
    <div className="space-y-5 sm:space-y-7" role="status">
      <span className="sr-only">Opening the page</span>
      <div className="surface-card relative isolate h-80 overflow-hidden">
        <LivingScene simple height="11rem" className="-z-10" />
      </div>
      <div className="skeleton h-32 rounded-[28px]" />
      <div className="skeleton h-24 rounded-[28px]" />
      <div className="skeleton h-24 rounded-[28px]" />
    </div>
  );
}

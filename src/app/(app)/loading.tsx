import { LivingScene } from "@/components/scenery/LivingScene";

/** Shown at once if a page is not ready yet, in the shape every page has. */
export default function AppLoading() {
  return (
    <div className="space-y-5 sm:space-y-7" role="status">
      <span className="sr-only">Opening the page</span>
      <div className="world-head h-72">
        <LivingScene simple height="15rem" className="world -z-10" />
      </div>
      <div className="skeleton h-32 rounded-[28px]" />
      <div className="skeleton h-24 rounded-[28px]" />
      <div className="skeleton h-24 rounded-[28px]" />
    </div>
  );
}

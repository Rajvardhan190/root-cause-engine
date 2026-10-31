import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { RouteTitle } from "../components/layout/RouteTitle";
import { Sidebar } from "../components/layout/Sidebar";
import { Topbar } from "../components/layout/Topbar";
import { PageTransition } from "../components/motion/PageTransition";
import { PlanBanner } from "../components/plan/PlanBanner";
import { DemoBanner } from "../components/demo/DemoBanner";
import { SampleDataBanner } from "../components/demo/SampleDataBanner";
import { PlanProvider } from "../context/PlanContext";

/**
 * Top-level application shell, matching the Stitch structure: a full-width
 * glass topbar across the top (wordmark, search, notifications, settings,
 * avatar), with the icon-rail sidebar and scrollable content below it —
 * rather than the sidebar running the full viewport height beside a
 * shorter topbar.
 *
 * The desktop rail hover-expands in place (reflowing content, per the
 * source markup); below `lg` it's an off-canvas drawer opened from the
 * Topbar's menu button.
 */
export function AppLayout() {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the mobile drawer whenever the route changes, so picking a nav
  // item doesn't leave the overlay sitting open on top of the new page.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setNavOpen(false);
  }, [pathname]);

  return (
    <PlanProvider>
      <div className="flex h-screen w-full flex-col overflow-hidden bg-[var(--color-bg-base)]">
        <RouteTitle />
        <Topbar onOpenNav={() => setNavOpen(true)} />
        <div className="flex min-h-0 flex-1">
          <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
          <main className="relative flex min-w-0 flex-1 flex-col overflow-y-auto">
            <DemoBanner />
            <PlanBanner />
            <SampleDataBanner />
            <PageTransition />
          </main>
        </div>
      </div>
    </PlanProvider>
  );
}

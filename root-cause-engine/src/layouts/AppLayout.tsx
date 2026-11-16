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
 * Top-level application shell: a full-width top bar (wordmark, current
 * page, search, notifications, settings, avatar), with the labelled sidebar
 * and the scrolling content below it. Below `lg` the sidebar is an
 * off-canvas drawer opened from the top bar's menu button.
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
      <div className="flex h-screen w-full flex-col overflow-hidden bg-[var(--color-bg-base)] [font-stretch:75%]">
        <RouteTitle />
        <Topbar onOpenNav={() => setNavOpen(true)} />
        <div className="flex min-h-0 flex-1">
          <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
          <main className="relative flex min-w-0 flex-1 flex-col overflow-y-auto">
            <DemoBanner />
            <PlanBanner />
            <SampleDataBanner />
            {/* Every screen gets the page gutter except the overview, whose
                network view runs edge to edge (it pads its own content). */}
            <div className={pathname === "/overview" ? undefined : "px-4 py-5 sm:px-6 lg:px-8 lg:py-6"}>
              <PageTransition />
            </div>
          </main>
        </div>
      </div>
    </PlanProvider>
  );
}

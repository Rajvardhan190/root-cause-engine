import { RouteTitle } from "../components/layout/RouteTitle";
import { MarketingFooter } from "../components/marketing/MarketingFooter";
import { MarketingNav } from "../components/marketing/MarketingNav";
import { PageTransition } from "../components/motion/PageTransition";

/**
 * Shell for every public marketing page (home, product, solutions,
 * pricing, resources, login, signup, demo). Deliberately separate from
 * `AppLayout` — no sidebar, no topbar-with-search, just a standard
 * marketing nav + footer — but built from the same design tokens
 * (`src/index.css`) so the visual identity is continuous once someone
 * clicks through into the product.
 */
export function MarketingLayout() {
  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-hidden bg-[var(--color-bg-base)]">
      <RouteTitle />
      <MarketingNav />
      <main className="min-w-0 flex-1">
        <PageTransition />
      </main>
      <MarketingFooter />
    </div>
  );
}

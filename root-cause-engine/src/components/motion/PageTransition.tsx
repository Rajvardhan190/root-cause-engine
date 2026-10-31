import { useLocation, useOutlet } from "react-router-dom";

/**
 * Renders each layout's current route with a quick fade-in, keyed by
 * pathname so every navigation replays it.
 *
 * This used to be a framer-motion `AnimatePresence mode="wait"` cross-fade,
 * which only shows the new page after the old one has finished fading out.
 * On a first visit (the animated home page plus the start-up splash) that
 * fade-out could hang, leaving the address on /pricing but the page blank
 * until a refresh. Now the new page appears immediately, and the fade is a
 * plain CSS animation that can never leave it hidden.
 */
export function PageTransition() {
  const location = useLocation();
  const outlet = useOutlet();

  return (
    <div key={location.pathname} className="page-enter">
      {outlet}
    </div>
  );
}

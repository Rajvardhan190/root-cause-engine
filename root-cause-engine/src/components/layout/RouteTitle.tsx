import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const BRAND = "Root-Cause Engine";

const TITLES: Record<string, string> = {
  "/product": "Product",
  "/solutions": "Solutions",
  "/pricing": "Pricing",
  "/resources": "Resources",
  "/docs": "Docs",
  "/privacy": "Privacy",
  "/terms": "Terms",
  "/login": "Log in",
  "/signup": "Sign up",
  "/forgot-password": "Reset your password",
  "/demo": "Book a demo",
  "/overview": "Overview",
  "/services": "Services",
  "/alerts": "Alerts",
  "/incidents": "Incidents",
  "/dependencies": "Dependencies",
  "/logs": "Logs",
  "/metrics": "Metrics",
  "/traces": "Traces",
  "/root-cause": "Root cause",
  "/settings": "Settings",
  "/plans": "Plans & billing",
  "/admin": "Admin Console",
};

/** Sets the browser tab title from the current route, so tabs and history are readable. */
export function RouteTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname === "/") {
      document.title = `${BRAND} · Find the root cause, not just the symptom`;
      return;
    }
    const key = pathname.replace(/\/+$/, "");
    const title = TITLES[key] ?? (key.startsWith("/incidents/") ? "Incident" : null);
    document.title = title ? `${title} · ${BRAND}` : BRAND;
  }, [pathname]);

  return null;
}

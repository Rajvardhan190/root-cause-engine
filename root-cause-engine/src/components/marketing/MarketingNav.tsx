import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/Button";
import { Logo } from "../ui/Logo";
import { cn } from "../../utils/cn";

const LINKS = [
  { label: "Product", to: "/product" },
  { label: "Solutions", to: "/solutions" },
  { label: "Docs", to: "/docs" },
  { label: "Resources", to: "/resources" },
  { label: "Pricing", to: "/pricing" },
];

const NAV_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  cn(
    "text-[13.5px] transition-colors",
    isActive ? "text-[var(--color-text-primary)]" : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]",
  );

/**
 * Public marketing top nav. Distinct from the in-app Sidebar/Topbar — no
 * dark side rail, just a slim top bar like every real marketing site —
 * but built from the same design tokens so the identity carries through
 * once a visitor clicks into the product.
 */
export function MarketingNav() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // Close the mobile menu on any route change / resize back to desktop.
  useEffect(() => {
    function handleResize() {
      if (window.innerWidth >= 768) setMobileOpen(false);
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg-base)]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-6">
        <NavLink to="/" className="shrink-0">
          <Logo size={18} withWordmark />
        </NavLink>

        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className={NAV_LINK_CLASS}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {isAuthenticated ? (
            <Button size="sm" variant="primary" onClick={() => navigate("/overview")}>
              Go to app
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => navigate("/login")}>
              Log in
            </Button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="flex h-9 w-9 items-center justify-center rounded-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)] md:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={19} strokeWidth={1.75} /> : <Menu size={19} strokeWidth={1.75} />}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            key="mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ overflow: "hidden" }}
            className="border-t border-[var(--color-border)] md:hidden"
          >
            <div className="px-5 py-4">
              <nav className="flex flex-col gap-3">
                {LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className="text-[14px] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                  >
                    {link.label}
                  </NavLink>
                ))}
              </nav>
              <div className="mt-4 flex flex-col gap-2 border-t border-[var(--color-border)] pt-4">
                {isAuthenticated ? (
                  <Button
                    variant="primary"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate("/overview");
                    }}
                  >
                    Go to app
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate("/login");
                    }}
                  >
                    Log in
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

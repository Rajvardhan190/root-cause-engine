import { NavLink } from "react-router-dom";
import { SIGNUPS_OPEN } from "../../lib/features";
import { Logo } from "../ui/Logo";

const COLUMNS: { heading: string; links: { label: string; to: string }[] }[] = [
  {
    heading: "Product",
    links: [
      { label: "Overview", to: "/product" },
      { label: "Pricing", to: "/pricing" },
      ...(SIGNUPS_OPEN ? [{ label: "Book a Demo", to: "/demo" }] : []),
    ],
  },
  {
    heading: "Solutions",
    links: [{ label: "By team", to: "/solutions" }],
  },
  {
    heading: "Resources",
    links: [
      { label: "Docs", to: "/docs" },
      { label: "FAQ", to: "/resources" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Privacy", to: "/privacy" },
      { label: "Terms", to: "/terms" },
    ],
  },
  {
    heading: "Account",
    links: [
      { label: "Log in", to: "/login" },
      ...(SIGNUPS_OPEN ? [{ label: "Start Free Trial", to: "/signup" }] : []),
    ],
  },
];

/** Standard marketing-site footer: brand mark, link columns, legal line. */
export function MarketingFooter() {
  return (
    <footer className="border-t border-[var(--color-border)]">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-6">
          <div className="col-span-2 flex flex-col gap-3">
            <Logo size={27} withWordmark />
            <p className="max-w-xs text-[19px] leading-relaxed text-[var(--color-text-muted)]">
              Connect your website, backend, server and database, and see which part failed first.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.heading} className="flex flex-col gap-2.5">
              <span className="font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
                {col.heading}
              </span>
              {col.links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className="text-[19px] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                >
                  {link.label}
                </NavLink>
              ))}
            </div>
          ))}
        </div>

        <div className="mt-10 border-t border-[var(--color-border)] pt-6 text-[17px] text-[var(--color-text-muted)]">
          © {new Date().getFullYear()} Root-Cause Engine. A portfolio project, still being built. Features marked
          &ldquo;coming soon&rdquo; and the preview screens use sample data.
        </div>
      </div>
    </footer>
  );
}

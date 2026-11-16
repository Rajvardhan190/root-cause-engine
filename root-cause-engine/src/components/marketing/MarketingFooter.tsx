import { NavLink } from "react-router-dom";
import { Logo } from "../ui/Logo";

const COLUMNS: { heading: string; links: { label: string; to: string }[] }[] = [
  {
    heading: "Product",
    links: [
      { label: "Overview", to: "/product" },
      { label: "Pricing", to: "/pricing" },
      { label: "Book a Demo", to: "/demo" },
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
      { label: "Start Free Trial", to: "/signup" },
    ],
  },
];

/** Standard marketing-site footer: brand mark, link columns, legal line. */
export function MarketingFooter() {
  return (
    <footer className="border-t border-[var(--color-border-strong)] bg-[var(--color-bg-surface)]">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-3 lg:grid-cols-7">
          <div className="col-span-2 flex flex-col gap-3 md:col-span-3 lg:col-span-2">
            <Logo size={27} withWordmark />
            <p className="max-w-xs text-[19px] leading-relaxed text-[var(--color-text-muted)]">
              Connect your website, backend, server and database, and see which part failed first.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.heading} className="flex flex-col gap-2.5">
              <span className="text-[15px] text-[var(--color-text-muted)]"># {col.heading}</span>
              {col.links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className="whitespace-nowrap text-[16px] text-[var(--color-text-secondary)] underline decoration-dotted underline-offset-4 hover:text-[var(--color-accent)]"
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

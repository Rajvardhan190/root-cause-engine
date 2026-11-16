import { ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { DemoButton } from "../components/demo/DemoButton";
import {
  BUILT_WITH,
  CAPABILITIES,
  ROADMAP,
  SECURITY,
  STEPS,
} from "../pages/marketing/MarketingHomePage";
import { cn } from "../utils/cn";
import { InvestigationCaptures } from "./InvestigationCaptures";
import { PricingTable } from "./PricingTable";
import { QuestionRows } from "./QuestionRows";

/** The one primary control on the public site: a square block of the signal green. */
export function PrimaryAction({ label, to, className }: { label: string; to: string; className?: string }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className={cn(
        "h-[48px] whitespace-nowrap bg-[var(--color-accent)] px-6 text-[16px] font-medium text-[var(--color-accent-ink)] transition-colors duration-100 [transition-timing-function:steps(1)] hover:bg-[var(--color-accent-strong)] active:bg-[var(--color-accent)]",
        className,
      )}
    >
      {label}
    </button>
  );
}

/** The quiet control: a 1px ink border, no fill. */
export function SecondaryAction({ label, to, className }: { label: string; to: string; className?: string }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className={cn(
        "h-[48px] whitespace-nowrap border border-[var(--color-text-secondary)] px-6 text-[16px] text-[var(--color-text-primary)] transition-colors duration-100 [transition-timing-function:steps(1)] hover:bg-[var(--color-bg-raised)] active:bg-[var(--color-bg-surface)]",
        className,
      )}
    >
      {label}
    </button>
  );
}

/** A section head: the heading, and its line as a `#` comment beneath. */
function Head({ title, line }: { title: string; line?: string }) {
  return (
    <div className="mb-12 flex flex-col gap-3">
      <h2 className="max-w-[24ch] text-[34px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[44px]">
        {title}
      </h2>
      {line && <p className="text-[17px] text-[var(--color-text-muted)]"># {line}</p>}
    </div>
  );
}

const SECTION = "border-t border-[var(--color-border)] py-[var(--section-gap-s)]";
const INNER = "mx-auto w-full max-w-[1440px] px-5 sm:px-8";

/**
 * The public home page, a Feature Stack: a centred corridor hero that leads
 * with the before and after of one outage; the product at work as a pinned
 * run (the claim held on the left while four captures of one investigation
 * pass on the right); what it does as a reference; how it works as a tool's
 * output; how it guards your data; the pricing table; the questions as rows;
 * where it is going; and the hero's action again.
 */
export function HomePage() {
  return (
    <div className="flex flex-col">
      {/* ---- Hero: a corridor, the head large, the before and after under it ---- */}
      <section className="flex min-h-[calc(100svh-170px)] items-center py-12">
        <div className="mx-auto flex w-full max-w-[52rem] flex-col items-center gap-7 px-5 text-center">
          <h1 className="max-w-none text-[44px] font-medium leading-[1.1] text-[var(--color-text-primary)] sm:text-[64px]">
            Find the root cause.
            <br />
            <span className="text-[var(--color-accent)]">Not just the symptom.</span>
          </h1>
          <p className="max-w-[44ch] text-[18px] leading-relaxed text-[var(--color-text-secondary)]">
            Connect your website, backend, server and database. Root-Cause Engine checks them for real, opens
            incidents by itself, and when something breaks, tells you which part most likely failed first and
            what to try.
          </p>
          <div className="flex flex-wrap items-start justify-center gap-3">
            <PrimaryAction label="Start Free Trial" to="/signup" />
            <DemoButton className="h-[48px] px-6" />
          </div>
          <p className="text-[15px] text-[var(--color-text-muted)]">
            # Free to try. No card needed.{" "}
            <Link to="/login" className="link-dotted">
              Already have an account? Log in
            </Link>
          </p>

          {/* The before and after of one outage, as a diff. */}
          <div className="well mt-4 w-full max-w-[44rem] text-left">
            <div className="flex justify-between border-b border-[var(--color-border-strong)] px-5 py-2.5 text-[14px] text-[var(--color-text-muted)]">
              <span>--- 14:32 what you see</span>
              <span>+++ what it tells you</span>
            </div>
            <div className="flex flex-col py-2 text-[16px]">
              <p className="diff-del px-5 py-1.5">The website goes down. It depends on the backend.</p>
              <p className="diff-add px-5 py-1.5">
                Likely cause: the database. It failed first, and everything above it depends on it.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---- The product at work: the claim pinned left, four captures passing right ---- */}
      <section className={SECTION}>
        <div className={cn(INNER, "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20")}>
          <div className="flex flex-col gap-5 lg:sticky lg:top-[150px] lg:self-start">
            <h2 className="text-[34px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[44px]">
              A red light is a symptom. The cause is further down.
            </h2>
            <p className="text-[17px] leading-relaxed text-[var(--color-text-secondary)]">
              When your website goes down, the real problem is often something it depends on. Root-Cause Engine
              keeps the chain between your parts, so when several things fail, you can tell which one failed first
              and what it took down with it.
            </p>
            <p className="text-[17px] leading-relaxed text-[var(--color-text-secondary)]">
              When several parts fail, it looks at who depends on whom and which failed first, then names the most
              likely cause with the evidence, how sure it is, and what to try. It is a best guess, and it says so.
            </p>
            <p className="text-[14px] text-[var(--color-text-muted)]">
              # Preview of the investigation view, shown with sample data.
            </p>
          </div>
          <InvestigationCaptures />
        </div>
      </section>

      {/* ---- What it does: a reference, one capability per row ---- */}
      <section className={SECTION}>
        <div className={INNER}>
          <Head
            title="What it does today, and what is coming"
            line="Each card is marked, so you always know what works now."
          />
          <ul className="grid grid-cols-1 border-t border-[var(--color-border-strong)] md:grid-cols-2 xl:grid-cols-3">
            {CAPABILITIES.map((cap, i) => (
              <li
                key={cap.title}
                className={cn(
                  "flex flex-col gap-3 border-b border-[var(--color-border)] py-7 md:px-6",
                  i % 2 === 1 && "md:border-l xl:border-l-0",
                  i % 3 !== 0 && "xl:border-l",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[14px] text-[var(--color-text-muted)]">{String(i + 1).padStart(2, "0")}</span>
                  <span
                    className={cn(
                      "border px-2 py-0.5 text-[13px]",
                      cap.state === "live"
                        ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                        : "border-dashed border-[var(--color-border-strong)] text-[var(--color-text-muted)]",
                    )}
                  >
                    {cap.state === "live" ? "Live" : "Coming soon"}
                  </span>
                </div>
                <span className="flex items-center gap-3 text-[20px] font-medium text-[var(--color-text-primary)] [font-stretch:112.5%]">
                  <cap.icon size={20} strokeWidth={1.75} className="shrink-0 text-[var(--color-accent)]" />
                  {cap.title}
                </span>
                <span className="text-[16px] leading-relaxed text-[var(--color-text-secondary)]">{cap.description}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---- How it works: four steps printed as a tool's output ---- */}
      <section className={cn(SECTION, "bg-[var(--color-bg-surface)]")}>
        <div className={INNER}>
          <Head
            title="How it works"
            line={"From “I have a website” to “I can see what’s wrong” in four steps."}
          />
          <ol className="grid grid-cols-1 border-y border-[var(--color-border-strong)] sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li
                key={step.number}
                className={cn(
                  "flex flex-col gap-4 border-[var(--color-border)] px-6 py-8",
                  i > 0 && "border-t sm:border-t-0 sm:border-l",
                  i === 2 && "sm:border-l-0 sm:border-t lg:border-t-0 lg:border-l",
                  i === 3 && "sm:border-t lg:border-t-0",
                )}
              >
                <span
                  className={cn(
                    "text-[80px] font-normal leading-none [font-stretch:112.5%]",
                    i === STEPS.length - 1 ? "text-[var(--color-accent)]" : "text-[var(--color-text-primary)]",
                  )}
                >
                  {step.number}
                </span>
                <span className="text-[18px] font-medium text-[var(--color-text-primary)]"># {step.title}</span>
                <span className="text-[16px] leading-relaxed text-[var(--color-text-secondary)]">{step.description}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---- Data: how it guards what you connect ---- */}
      <section className={SECTION}>
        <div className={cn(INNER, "grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]")}>
          <div className="flex flex-col gap-4">
            <ShieldCheck size={28} strokeWidth={1.75} className="text-[var(--color-accent)]" />
            <h2 className="text-[34px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[44px]">
              Built to be careful with your data
            </h2>
          </div>
          <dl className="grid grid-cols-1 border-t border-[var(--color-border-strong)] sm:grid-cols-2">
            {SECURITY.map((item, i) => (
              <div
                key={item.title}
                className={cn("flex flex-col gap-2 border-b border-[var(--color-border)] py-6 sm:px-6", i % 2 === 1 && "sm:border-l")}
              >
                <dt className="text-[18px] font-medium text-[var(--color-text-primary)]">{item.title}</dt>
                <dd className="text-[16px] leading-relaxed text-[var(--color-text-secondary)]">{item.description}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---- Pricing, the action beside the price ---- */}
      <section className={SECTION} id="pricing">
        <div className={INNER}>
          <Head
            title="Simple pricing that scales with your team"
            line="Every new account gets 7 days of Pro for free, no card needed. After that, website and API checks stay free forever."
          />
          <PricingTable />
          <p className="mt-5 text-[15px] text-[var(--color-text-muted)]">
            # Prices in Indian rupees. Pay securely with Razorpay from your dashboard; card details never reach our
            servers.
          </p>
        </div>
      </section>

      {/* ---- Questions as rows ---- */}
      <section className={SECTION}>
        <div className={cn(INNER, "grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]")}>
          <div className="flex flex-col gap-4">
            <h2 className="text-[34px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[44px]">
              Get up to speed quickly
            </h2>
            <p className="text-[17px] text-[var(--color-text-muted)]"># Answers to the questions people usually ask first.</p>
          </div>
          <QuestionRows limit={6} />
        </div>
      </section>

      {/* ---- Where it is going ---- */}
      <section className={SECTION}>
        <div className={INNER}>
          <Head title={"Where it is, and where it’s going"} line="An honest list, so you know what to expect." />
          <div className="grid grid-cols-1 border border-[var(--color-border-strong)] md:grid-cols-3">
            {ROADMAP.map((column, i) => (
              <div key={column.heading} className={cn("flex flex-col", i > 0 && "border-t border-[var(--color-border-strong)] md:border-t-0 md:border-l")}>
                <span
                  className={cn(
                    "border-b border-[var(--color-border-strong)] px-5 py-3 text-[17px] font-medium",
                    i === 0 ? "text-[var(--color-accent)]" : "text-[var(--color-text-secondary)]",
                  )}
                >
                  {column.heading}
                </span>
                <ul className="flex flex-col py-2 text-[15.5px]">
                  {column.items.map((item) => (
                    <li key={item} className={i === 0 ? "diff-add px-5 py-1" : "px-5 py-1 text-[var(--color-text-secondary)]"}>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- The hero's action again, in a short band ---- */}
      <section className="border-t border-[var(--color-border-strong)] bg-[var(--color-accent-muted)] py-[var(--space-3xl)]">
        <div className={cn(INNER, "flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between")}>
          <div className="flex flex-col gap-4">
            <h2 className="max-w-[22ch] text-[34px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[48px]">
              Connect your first website in a minute.
            </h2>
            <p className="text-[16px] text-[var(--color-text-muted)]">
              # Built with {BUILT_WITH.join(", ")}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <PrimaryAction label="Start Free Trial" to="/signup" />
            <SecondaryAction label="Read the docs" to="/docs" />
          </div>
        </div>
      </section>
    </div>
  );
}

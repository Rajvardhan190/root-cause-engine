import type { ReactNode } from "react";

interface PageHeroProps {
  /** The page's plain name (Pricing, Docs, Privacy). Set as the page heading. */
  eyebrow: string;
  /** The page's claim, set beneath the heading as its lede. */
  title: string;
  description: string;
  children?: ReactNode;
}

/**
 * The header of every marketing page below the homepage. The plain page name
 * is the heading (it used to sit above as a small tracked label), the claim
 * is the lede beside it, and the description follows. Left-aligned and still.
 */
export function PageHero({ eyebrow, title, description, children }: PageHeroProps) {
  return (
    <section className="border-b border-[var(--color-border)] py-14 sm:py-16">
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-5 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end lg:gap-12">
        <h1 className="text-[44px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[58px]">
          {eyebrow}
        </h1>
        <div className="flex flex-col gap-3">
          <p className="text-[22px] font-medium leading-[1.3] text-[var(--color-accent)]">
            {title}
          </p>
          <p className="max-w-[60ch] text-[17px] leading-relaxed text-[var(--color-text-muted)]"># {description}</p>
          {children && <div className="mt-2">{children}</div>}
        </div>
      </div>
    </section>
  );
}

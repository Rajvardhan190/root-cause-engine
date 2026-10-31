import type { ReactNode } from "react";
import { StaggerGroup, StaggerItem } from "../motion/Reveal";

interface PageHeroProps {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}

/**
 * Consistent sub-page header for every marketing page below the homepage.
 * The eyebrow/title/description stagger in on mount (not scroll — this is
 * always the first thing on the page) so every marketing sub-page opens
 * with the same small, consistent flourish.
 */
export function PageHero({ eyebrow, title, description, children }: PageHeroProps) {
  return (
    <section className="border-b border-[var(--color-border)] py-14 sm:py-16">
      <StaggerGroup className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-5 text-center sm:px-6">
        <StaggerItem>
          <span className="font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
            {eyebrow}
          </span>
        </StaggerItem>
        <StaggerItem>
          <h1 className="text-[42px] font-semibold leading-tight text-[var(--color-text-primary)] sm:text-[48px]">
            {title}
          </h1>
        </StaggerItem>
        <StaggerItem className="max-w-xl">
          <p className="text-[21px] leading-relaxed text-[var(--color-text-secondary)]">
            {description}
          </p>
        </StaggerItem>
        {children && <StaggerItem>{children}</StaggerItem>}
      </StaggerGroup>
    </section>
  );
}

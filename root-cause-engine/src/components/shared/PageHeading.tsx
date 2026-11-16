interface PageHeadingProps {
  /** The question this page answers, shown at the start of the line under
   *  the title, per the app's "design around questions" navigation model
   *  (Overview: "Is everything okay?", Services: "Which component is
   *  affected?", etc.). */
  question: string;
  /** Plain-language name, shown first and larger. */
  simple: string;
  /** The real technical term, shown second and smaller (never removed),
   *  just introduced after the plain-language name so a first-time user
   *  learns the vocabulary naturally instead of hitting it cold. */
  technical: string;
  /** One line explaining what the technical term actually means. */
  description: string;
}

/**
 * Shared page header for the technical sections (Services, Dependencies,
 * Logs, Metrics, Traces and others): the plain name as the heading with the
 * real technical term beside it, then the question the page answers and a
 * one-line explanation. It sits above a page's own summary header.
 */
export function PageHeading({ question, simple, technical, description }: PageHeadingProps) {
  return (
    <div className="flex flex-col gap-1.5 px-1">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-[28px] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--color-text-primary)]">
          {simple}
        </h1>
        <span className="text-[16px] text-[var(--color-text-muted)]">/ {technical}</span>
      </div>
      <p className="max-w-[80ch] text-[15.5px] leading-relaxed text-[var(--color-text-muted)]">
        <span className="font-medium text-[var(--color-text-secondary)]">{question}</span> {description}
      </p>
    </div>
  );
}

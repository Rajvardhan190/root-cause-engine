interface PageHeadingProps {
  /** The question this page answers — shown as a small eyebrow above the
   *  title, per the app's "design around questions" navigation model
   *  (Overview: "Is everything okay?", Services: "Which component is
   *  affected?", etc.). */
  question: string;
  /** Plain-language name, shown first and larger. */
  simple: string;
  /** The real technical term, shown second and smaller — never removed,
   *  just introduced after the plain-language name so a first-time user
   *  learns the vocabulary naturally instead of hitting it cold. */
  technical: string;
  /** One line explaining what the technical term actually means. */
  description: string;
}

/**
 * Shared page-header pattern for the more technical sections (Services,
 * Dependencies, Logs, Metrics, Traces): question first, then a simple
 * name with the real technical term right after it, then a one-line
 * explanation. Nothing here replaces a page's existing summary header —
 * this sits above it as the plain-language entry point into an otherwise
 * technical screen.
 */
export function PageHeading({ question, simple, technical, description }: PageHeadingProps) {
  return (
    <div className="flex flex-col gap-0.5 px-1">
      <span className="label-caps text-[16px] text-[var(--color-text-muted)]">{question}</span>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h1 className="text-[24px] font-semibold text-[var(--color-text-primary)]">{simple}</h1>
        <span className="data-mono text-[17px] text-[var(--color-text-muted)]">/ {technical}</span>
      </div>
      <p className="text-[18px] leading-relaxed text-[var(--color-text-secondary)]">{description}</p>
    </div>
  );
}

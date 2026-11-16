import { FAQS } from "../pages/marketing/ResourcesPage";

/**
 * The questions as rows: each one a native disclosure (keyboard and screen
 * reader ready without script), the question wide on the left, a + that
 * turns to a - when it is open.
 */
export function QuestionRows({ limit }: { limit?: number }) {
  const items = limit ? FAQS.slice(0, limit) : FAQS;
  return (
    <div className="border-t border-[var(--color-border-strong)]">
      {items.map((faq) => (
        <details key={faq.question} className="group border-b border-[var(--color-border)]">
          <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-6 py-4 text-[18px] text-[var(--color-text-primary)] hover:text-[var(--color-accent)] [&::-webkit-details-marker]:hidden">
            <span>{faq.question}</span>
            <span aria-hidden="true" className="shrink-0 text-[22px] text-[var(--color-accent)]">
              <span className="group-open:hidden">+</span>
              <span className="hidden group-open:inline">-</span>
            </span>
          </summary>
          <p className="max-w-[72ch] pb-6 text-[16px] leading-relaxed text-[var(--color-text-secondary)]">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}

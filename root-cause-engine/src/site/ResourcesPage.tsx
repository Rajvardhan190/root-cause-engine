import { PrimaryAction } from "./HomePage";
import { QuestionRows } from "./QuestionRows";

/**
 * Resources, as an index: the questions are the page, set as rows, with the
 * way to the full docs beside the head.
 */
export function ResourcesPage() {
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
      <div className="flex flex-col gap-5 lg:sticky lg:top-[150px] lg:self-start">
        <h1 className="max-w-none text-[44px] font-medium leading-[1.1] text-[var(--color-text-primary)] sm:text-[56px]">
          Resources
        </h1>
        <p className="text-[22px] leading-[1.3] text-[var(--color-accent)]">Get up to speed quickly</p>
        <p className="text-[16px] text-[var(--color-text-muted)]"># Answers to the questions people usually ask first.</p>
        <PrimaryAction label="Read the docs" to="/docs" className="w-fit" />
      </div>
      <QuestionRows />
    </div>
  );
}

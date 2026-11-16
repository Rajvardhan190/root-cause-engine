import { PricingTable } from "./PricingTable";
import { QuestionRows } from "./QuestionRows";

/**
 * Pricing, as a counter: a short head, the plans table as the page's lead
 * with the action under each price, the payment note, then the questions.
 */
export function PricingPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-[var(--section-gap-s)] px-5 py-16 sm:px-8">
      <section className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
          <h1 className="max-w-none text-[44px] font-medium leading-[1.1] text-[var(--color-text-primary)] sm:text-[60px]">
            Pricing
          </h1>
          <div className="flex flex-col gap-2">
            <p className="text-[22px] leading-[1.3] text-[var(--color-accent)]">Simple pricing that scales with your team</p>
            <p className="text-[16px] text-[var(--color-text-muted)]">
              # Every new account gets 7 days of Pro for free, no card needed. After that, website and API checks stay
              free forever.
            </p>
          </div>
      </section>
      <section className="-mt-[calc(var(--section-gap-s)-40px)] flex flex-col gap-5">
        <PricingTable />
        <p className="text-[15px] text-[var(--color-text-muted)]">
          # Prices in Indian rupees. Pay securely with Razorpay from your dashboard; card details never reach our
          servers.
        </p>
      </section>

      <section className="grid gap-10 border-t border-[var(--color-border)] pt-[var(--section-gap-s)] lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <h2 className="text-[34px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[40px]">Questions</h2>
        <QuestionRows />
      </section>
    </div>
  );
}

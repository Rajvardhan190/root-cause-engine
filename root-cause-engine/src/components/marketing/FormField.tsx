import type { ReactNode } from "react";

export const FIELD_CLASS =
  "h-9 w-full rounded-md border border-[var(--color-text-disabled)] bg-[var(--color-bg-deep)] px-2.5 text-[19.5px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]";

interface FormFieldProps {
  label: string;
  htmlFor: string;
  children: ReactNode;
  hint?: string;
}

/** Label + control + optional hint, consistent across every marketing form. */
export function FormField({ label, htmlFor, children, hint }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[19px] font-medium text-[var(--color-text-primary)]">
        {label}
      </label>
      {children}
      {hint && <span className="text-[17px] text-[var(--color-text-muted)]">{hint}</span>}
    </div>
  );
}

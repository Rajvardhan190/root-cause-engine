interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  /** Visually hides the label text while keeping it for screen readers. */
  hideLabel?: boolean;
}

/**
 * Minimal toggle switch, matching the flat/no-shadow design language.
 * Renders as a real `role="switch"` button so it's keyboard-operable
 * (Space/Enter toggles) and announces its state to assistive tech.
 */
export function Switch({ checked, onChange, label, hideLabel = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${
        checked
          ? "border-[var(--color-accent)] bg-[var(--color-accent)]"
          : "border-[var(--color-border-strong)] bg-[var(--color-bg-raised)]"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[var(--color-bg-base)] transition-transform ${
          checked ? "translate-x-[18px]" : "translate-x-[3px]"
        }`}
      />
      <span className={hideLabel ? "sr-only" : "hidden"}>{label}</span>
    </button>
  );
}

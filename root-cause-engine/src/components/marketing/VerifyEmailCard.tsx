import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/Button";
import { AuthCard } from "./AuthCard";
import { FIELD_CLASS, FormField } from "./FormField";

/**
 * "Check your email": the 6-digit code that proves the new account owns its
 * email address. Shown after sign-up, and when an unconfirmed account logs in.
 */
export function VerifyEmailCard({
  email,
  onVerified,
  onTwoStep,
  onBack,
}: {
  email: string;
  onVerified: () => void;
  onTwoStep: () => void;
  onBack: () => void;
}) {
  const { completeVerification, resendVerification } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const { twoStepRequired } = await completeVerification(code);
      if (twoStepRequired) onTwoStep();
      else onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError(null);
    setInfo(null);
    try {
      await resendVerification();
      setInfo("We've sent a new code. Check your inbox (and the spam folder).");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send a new code.");
    }
  }

  return (
    <AuthCard
      title="Check your email"
      description={`We sent a 6-digit code to ${email || "your email address"}. Type it below to confirm it's yours.`}
      footer={
        <button type="button" onClick={onBack} className="inline-flex min-h-[44px] items-center whitespace-nowrap font-medium text-[var(--color-accent)] underline decoration-[var(--color-border-strong)] underline-offset-4 hover:decoration-[var(--color-accent)]">
          Back
        </button>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <FormField label="Code" htmlFor="verify-code">
          <input
            id="verify-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            maxLength={6}
            className={`${FIELD_CLASS} font-mono tracking-widest`}
          />
        </FormField>
        {error && (
          <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[17px] text-[var(--color-critical-strong)]">
            {error}
          </p>
        )}
        {info && <p className="text-[16.5px] text-[var(--color-healthy-strong)]">{info}</p>}
        <Button type="submit" variant="primary" className="mt-1 h-[48px]" disabled={busy}>
          {busy ? "Checking…" : "Confirm email"}
        </Button>
        <button
          type="button"
          onClick={() => void resend()}
          className="text-[17px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:underline"
        >
          Didn&rsquo;t get it? Send a new code
        </button>
      </form>
    </AuthCard>
  );
}

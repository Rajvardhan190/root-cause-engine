import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthCard } from "../../components/marketing/AuthCard";
import { FIELD_CLASS, FormField } from "../../components/marketing/FormField";
import { Button } from "../../components/ui/Button";
import { apiForgotPassword, apiResetPassword } from "../../lib/api";

type Step = "request" | "reset" | "done";

/**
 * Password reset flow (see the backend's /auth/forgot-password and
 * /auth/reset-password). Normally the reset code would arrive by email; this
 * local app has no mail server, so step 1 shows the code on screen and step 2
 * uses it to set a new password.
 */
export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await apiForgotPassword(email.trim());
      // The server never says whether the email has an account. The code is shown here only on a
      // local test setup; normally it arrives by email (or from an administrator).
      setToken(result.token ?? "");
      setInfo(result.message);
      setStep("reset");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start a password reset.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      // Use the code the user typed/pasted in (not the one we hold in state),
      // so this mirrors a real "enter the code from your email" step — a wrong
      // code is rejected by the backend.
      await apiResetPassword(code.trim(), newPassword);
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset your password.");
    } finally {
      setSubmitting(false);
    }
  }

  const errorBox = error ? (
    <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[17px] text-[var(--color-critical-strong)]">
      {error}
    </p>
  ) : null;

  if (step === "done") {
    return (
      <AuthCard
        title="Password reset"
        description="Your password has been changed."
      >
        <div className="flex flex-col gap-4">
          <p className="rounded-sm border border-[var(--color-healthy)]/40 bg-[var(--color-healthy-muted)] px-3 py-2 text-[17px] text-[var(--color-healthy-strong)]">
            All set. You can now log in with your new password.
          </p>
          <Button type="button" variant="primary" className="h-[48px]" onClick={() => navigate("/login")}>
            Go to log in
          </Button>
        </div>
      </AuthCard>
    );
  }

  if (step === "reset") {
    return (
      <AuthCard
        title="Set a new password"
        description={
          token
            ? "Copy the reset code below, paste it in, and choose a new password."
            : "Enter the reset code you received, and choose a new password."
        }
        footer={
          <>
            Remembered it?{" "}
            <button type="button" onClick={() => navigate("/login")} className="inline-flex min-h-[44px] items-center whitespace-nowrap font-medium text-[var(--color-accent)] underline decoration-[var(--color-border-strong)] underline-offset-4 hover:decoration-[var(--color-accent)]">
              Back to log in
            </button>
          </>
        }
      >
        <form className="flex flex-col gap-4" onSubmit={handleReset}>
          {token ? (
            <div className="rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-3 py-2.5">
              <p className="text-[15px] text-[var(--color-text-muted)]">
                Your reset code (shown here because this is a local test setup; normally it is emailed):
              </p>
              <p className="mt-1 break-all font-mono text-[15px] text-[var(--color-text-secondary)]">{token}</p>
            </div>
          ) : (
            info && (
              <p className="rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-3 py-2.5 text-[16px] text-[var(--color-text-secondary)]">
                {info}
              </p>
            )
          )}

          <FormField label="Reset code" htmlFor="reset-code">
            <input
              id="reset-code"
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={token ? "Paste the code from above" : "The code you received"}
              className={FIELD_CLASS}
              autoComplete="one-time-code"
            />
          </FormField>

          <FormField label="New password" htmlFor="reset-password">
            <input
              id="reset-password"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              className={FIELD_CLASS}
              autoComplete="new-password"
            />
          </FormField>

          {errorBox}

          <Button type="submit" variant="primary" className="mt-1 h-[48px]" disabled={submitting}>
            {submitting ? "Saving…" : "Set new password"}
          </Button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Reset your password"
      description="Enter your account email and we'll give you a reset code."
      footer={
        <>
          Remembered it?{" "}
          <button type="button" onClick={() => navigate("/login")} className="inline-flex min-h-[44px] items-center whitespace-nowrap font-medium text-[var(--color-accent)] underline decoration-[var(--color-border-strong)] underline-offset-4 hover:decoration-[var(--color-accent)]">
            Back to log in
          </button>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleRequest}>
        <FormField label="Email" htmlFor="forgot-email">
          <input
            id="forgot-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className={FIELD_CLASS}
            autoComplete="email"
          />
        </FormField>

        {errorBox}

        <Button type="submit" variant="primary" className="mt-1 h-[48px]" disabled={submitting}>
          {submitting ? "Checking…" : "Get reset code"}
        </Button>
      </form>
    </AuthCard>
  );
}

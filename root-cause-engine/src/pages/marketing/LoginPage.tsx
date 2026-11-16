import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AuthCard } from "../../components/marketing/AuthCard";
import { FIELD_CLASS, FormField } from "../../components/marketing/FormField";
import { Button } from "../../components/ui/Button";
import { DemoButton } from "../../components/demo/DemoButton";
import { VerifyEmailCard } from "../../components/marketing/VerifyEmailCard";
import { useAuth } from "../../context/AuthContext";

/**
 * Real login against the backend (see AuthContext / src/lib/api.ts). The
 * email + password are checked by the server; a wrong password comes back as
 * an error that's shown inline. Accounts with two-step login then get a second
 * screen for the 6-digit code from their authenticator app. On success the
 * visitor is sent back to wherever RequireAuth intercepted them, or
 * `/overview` by default.
 */
export function LoginPage() {
  const { login, completeTwoStep } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [step, setStep] = useState<"password" | "code" | "verify">("password");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function goOn() {
    const from = (location.state as { from?: string } | null)?.from;
    navigate(from || "/overview", { replace: true });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { twoStepRequired, verificationRequired } = await login(email, password, remember);
      if (verificationRequired) {
        setStep("verify");
        setPassword("");
      } else if (twoStepRequired) {
        setStep("code");
        setPassword("");
      } else {
        goOn();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log you in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await completeTwoStep(code);
      goOn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code didn't work. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const errorBox = error && (
    <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[17px] text-[var(--color-critical-strong)]">
      {error}
    </p>
  );

  if (step === "verify") {
    return (
      <VerifyEmailCard
        email={email}
        onVerified={goOn}
        onTwoStep={() => setStep("code")}
        onBack={() => setStep("password")}
      />
    );
  }

  if (step === "code") {
    return (
      <AuthCard
        title="Enter your code"
        description="Open your authenticator app and type the 6-digit code for Root-Cause Engine."
        footer={
          <button
            type="button"
            onClick={() => {
              setStep("password");
              setCode("");
              setError(null);
            }}
            className="inline-flex min-h-[44px] items-center whitespace-nowrap font-medium text-[var(--color-accent)] underline decoration-[var(--color-border-strong)] underline-offset-4 hover:decoration-[var(--color-accent)]"
          >
            Back to email and password
          </button>
        }
      >
        <form className="flex flex-col gap-4" onSubmit={handleCode}>
          <FormField label="Code" htmlFor="login-code">
            <input
              id="login-code"
              type="text"
              inputMode="text"
              autoComplete="one-time-code"
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              maxLength={20}
              className={`${FIELD_CLASS} font-mono tracking-widest`}
            />
          </FormField>
          <p className="text-[16px] text-[var(--color-text-muted)]">
            Lost your phone? Type one of your recovery codes instead (like abcde-fghjk). Each works once.
          </p>
          {errorBox}
          <Button type="submit" variant="primary" className="mt-1 h-[48px]" disabled={submitting}>
            {submitting ? "Checking…" : "Log in"}
          </Button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Log in"
      description="Welcome back. Pick up your investigation where you left off."
      footer={
        <>
          Don&rsquo;t have an account?{" "}
          <button type="button" onClick={() => navigate("/signup")} className="inline-flex min-h-[44px] items-center whitespace-nowrap font-medium text-[var(--color-accent)] underline decoration-[var(--color-border-strong)] underline-offset-4 hover:decoration-[var(--color-accent)]">
            Start a free trial
          </button>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <FormField label="Email" htmlFor="login-email">
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className={FIELD_CLASS}
            autoComplete="email"
          />
        </FormField>

        <FormField label="Password" htmlFor="login-password">
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className={FIELD_CLASS}
            autoComplete="current-password"
          />
        </FormField>

        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <label
            className="flex items-center gap-2 text-[19px] text-[var(--color-text-secondary)]"
            title="Untick on a shared computer: you are signed out when the browser closes."
          >
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-3.5 w-3.5 rounded-xs border-[var(--color-border-strong)] accent-[var(--color-accent)]"
            />
            Remember me
          </label>
          <button
            type="button"
            onClick={() => navigate("/forgot-password")}
            className="inline-flex min-h-[44px] items-center whitespace-nowrap text-[19px] text-[var(--color-text-secondary)] underline decoration-[var(--color-border-strong)] underline-offset-4 hover:text-[var(--color-text-primary)]"
          >
            Forgot password?
          </button>
        </div>

        {errorBox}

        <Button type="submit" variant="primary" className="mt-1 h-[48px]" disabled={submitting}>
          {submitting ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <div className="mt-4 flex flex-col items-center gap-2 border-t border-[var(--color-border)] pt-4 text-center">
        <p className="text-[16px] text-[var(--color-text-muted)]">Just looking? See a demo company with live data, no account needed.</p>
        <DemoButton className="h-[48px] w-full" />
      </div>
    </AuthCard>
  );
}

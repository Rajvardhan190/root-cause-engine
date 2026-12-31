import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthCard } from "../../components/marketing/AuthCard";
import { FIELD_CLASS, FormField } from "../../components/marketing/FormField";
import { VerifyEmailCard } from "../../components/marketing/VerifyEmailCard";
import { DemoButton } from "../../components/demo/DemoButton";
import { Button } from "../../components/ui/Button";
import { useAuth } from "../../context/AuthContext";
import { SIGNUPS_OPEN } from "../../lib/features";

/**
 * Real account creation against the backend (see AuthContext / src/lib/api.ts).
 * The account is saved in PostgreSQL with a hashed password; errors (e.g. the
 * email is already registered) are shown inline. On success the new user is
 * logged straight in and sent to the app.
 */
export function SignupPage() {
  return SIGNUPS_OPEN ? <SignupForm /> : <SignupsClosed />;
}

/** A demo-only site: say so, and offer the demo instead. */
function SignupsClosed() {
  return (
    <AuthCard
      title="New accounts are closed"
      description="This is a portfolio project. You can explore everything in the live demo, no account needed."
      footer="The demo is a made-up online store with live, moving data."
    >
      <DemoButton variant="primary" className="h-10 w-full" />
    </AuthCard>
  );
}

function SignupForm() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // New accounts land on Services with a short welcome, so the first thing they see is where to connect.
  const goToApp = () => navigate("/services?welcome=1", { replace: true });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { verificationRequired } = await signup({ name, email, company, password });
      if (verificationRequired) setVerifying(true);
      else goToApp();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (verifying) {
    return (
      <VerifyEmailCard
        email={email}
        onVerified={goToApp}
        onTwoStep={() => navigate("/login", { replace: true })}
        onBack={() => setVerifying(false)}
      />
    );
  }

  return (
    <AuthCard
      title="Start your free trial"
      description="No credit card required. Set up in under a minute."
      footer={
        <>
          Already have an account?{" "}
          <button type="button" onClick={() => navigate("/login")} className="font-medium text-[var(--color-accent-strong)] hover:underline">
            Log in
          </button>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <FormField label="Name" htmlFor="signup-name">
          <input
            id="signup-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jordan Lee"
            className={FIELD_CLASS}
            autoComplete="name"
          />
        </FormField>

        <FormField label="Work Email" htmlFor="signup-email">
          <input
            id="signup-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className={FIELD_CLASS}
            autoComplete="email"
          />
        </FormField>

        <FormField label="Company" htmlFor="signup-company">
          <input
            id="signup-company"
            type="text"
            required
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Acme Inc."
            className={FIELD_CLASS}
            autoComplete="organization"
          />
        </FormField>

        <FormField label="Password" htmlFor="signup-password">
          <input
            id="signup-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className={FIELD_CLASS}
            autoComplete="new-password"
          />
        </FormField>

        {error && (
          <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[17px] text-[var(--color-critical-strong)]">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" className="mt-1 h-9" disabled={submitting}>
          {submitting ? "Creating account…" : "Create Account"}
        </Button>

        <p className="text-center text-[17px] text-[var(--color-text-muted)]">
          Your account is created on your local backend and stored in PostgreSQL.
        </p>
      </form>
    </AuthCard>
  );
}

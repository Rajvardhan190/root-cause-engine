import { useCallback, useEffect, useState } from "react";
import { ScreenHeader } from "../app-shell/screen";
import { Link, useNavigate } from "react-router-dom";
import { UpgradeButton, UpgradeMessage } from "../components/plan/UpgradeButton";
import { daysLeft, usePlan } from "../context/PlanContext";
import { Download, Gem, KeyRound, LogOut, ShieldCheck, Sparkles, Trash2, UserRound } from "lucide-react";
import QRCode from "qrcode";
import { Button } from "../components/ui/Button";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../components/ui/Panel";
import { useAuth } from "../context/AuthContext";
import {
  addSampleData,
  fetchSampleData,
  removeSampleData,
  type SampleDataStatus,
  changePassword,
  deleteAccount,
  disableTwoStep,
  downloadMyData,
  enableTwoStep,
  fetchAccount,
  newRecoveryCodes,
  signOutEverywhere,
  startTwoStep,
  type Account,
} from "../services/accountApi";

const INPUT =
  "w-full rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2.5 py-1.5 text-[15.5px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)] focus:outline-none";

function Message({ kind, text }: { kind: "ok" | "error"; text: string }) {
  return (
    <p
      className={
        kind === "ok"
          ? "text-[14.5px] text-[var(--color-healthy-strong)]"
          : "rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[14.5px] text-[var(--color-critical-strong)]"
      }
      role={kind === "error" ? "alert" : "status"}
    >
      {text}
    </p>
  );
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

/**
 * Account & security: who you are, your password, two-step login with an
 * authenticator app, signing out other devices, and your data (download it,
 * or delete the account and everything in it).
 */
const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "plan", label: "Plan" },
  { id: "sample-data", label: "Sample data" },
  { id: "password", label: "Password" },
  { id: "two-step", label: "Two-step login" },
  { id: "sessions", label: "Signed-in devices" },
  { id: "data", label: "Your data" },
];

export function SettingsPage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchAccount()
      .then((a) => {
        setAccount(a);
        setError(null);
      })
      .catch((err: unknown) => setError(errorText(err, "Could not load your account.")));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Account & security"
        technical="Settings"
        line="Is my account safe? Your password, two-step login, signed-in devices and your data."
      />
      {error && <Message kind="error" text={error} />}
      {account && (
        <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          {/* An index of the sections; each one a jump within the page. */}
          <nav aria-label="Settings sections" className="flex flex-col lg:sticky lg:top-0 lg:self-start">
            {SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="flex min-h-[40px] items-center border-l-2 border-[var(--color-border)] px-3 text-[14px] text-[var(--color-text-secondary)] hover:border-[var(--color-accent)] hover:text-[var(--color-text-primary)]"
              >
                {sec.label}
              </a>
            ))}
          </nav>
          <div className="flex min-w-0 flex-col gap-6">
            <div id="profile" className="scroll-mt-4"><ProfilePanel account={account} /></div>
            <div id="plan" className="scroll-mt-4"><PlanPanel /></div>
            <div id="sample-data" className="scroll-mt-4"><SampleDataPanel /></div>
            <div id="password" className="scroll-mt-4"><PasswordPanel /></div>
            <div id="two-step" className="scroll-mt-4"><TwoStepPanel account={account} onChanged={load} /></div>
            <div id="sessions" className="scroll-mt-4"><SessionsPanel /></div>
            <div id="data" className="scroll-mt-4"><DataPanel account={account} /></div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProfilePanel({ account }: { account: Account }) {
  const rows: [string, string][] = [
    ["Name", account.name],
    ["Email", account.email],
    ["Company", account.company],
    ["Role", account.role === "admin" ? "Administrator" : "Member"],
    ["Account created", new Date(account.createdAt).toLocaleDateString()],
    ["Last sign-in", account.lastLoginAt ? new Date(account.lastLoginAt).toLocaleString() : "—"],
  ];
  return (
    <Panel>
      <PanelHeader>
        <PanelTitle className="flex items-center gap-2">
          <UserRound size={19} strokeWidth={1.75} /> Your account
        </PanelTitle>
      </PanelHeader>
      <PanelBody>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-col">
              <dt className="label-caps text-[13.5px] text-[var(--color-text-muted)]">{label}</dt>
              <dd className="break-words text-[15.5px] text-[var(--color-text-primary)]">{value}</dd>
            </div>
          ))}
        </dl>
      </PanelBody>
    </Panel>
  );
}

function PlanPanel() {
  const { plan } = usePlan();

  if (!plan) return null;
  const canPay = plan.planId === "free" || plan.planId === "trial" || (plan.planId === "pro" && !plan.complimentary);
  const limited = plan.maxServices !== null;
  const pct = limited ? Math.min(100, (plan.usedServices / Math.max(1, plan.maxServices!)) * 100) : 0;
  const full = limited && plan.usedServices >= plan.maxServices!;

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle className="flex items-center gap-2">
          <Gem size={19} strokeWidth={1.75} /> Your plan
        </PanelTitle>
        <span className="font-mono text-[14px] text-[var(--color-accent-strong)]">{plan.planName}</span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <p className="text-[15px] text-[var(--color-text-secondary)]">
            Services:{" "}
            <strong className="text-[var(--color-text-primary)]">
              {plan.usedServices}
              {limited ? ` of ${plan.maxServices}` : " (unlimited)"}
            </strong>
          </p>
          {limited && (
            <div className="h-2 max-w-md overflow-hidden rounded-full bg-[var(--color-bg-raised)]" role="meter"
              aria-valuemin={0} aria-valuemax={plan.maxServices!} aria-valuenow={plan.usedServices} aria-label="Services used">
              <div className="h-full rounded-full"
                style={{ width: `${pct}%`, background: full ? "var(--color-critical)" : "var(--color-accent)" }} />
            </div>
          )}
          <p className="text-[15px] text-[var(--color-text-secondary)]">
            Incident history:{" "}
            <strong className="text-[var(--color-text-primary)]">
              {plan.incidentHistoryDays === null ? "all of it" : `last ${plan.incidentHistoryDays} days`}
            </strong>
          </p>
          <p className="text-[15px] text-[var(--color-text-secondary)]">
            Dashboard:{" "}
            <strong className="text-[var(--color-text-primary)]">
              {plan.fullAccess
                ? "everything unlocked"
                : "website & API checks, alerts and incidents (logs, metrics, traces, dependencies and root cause need Pro)"}
            </strong>
          </p>
          {plan.trialEndsAt && (
            <p className="text-[14.5px] text-[var(--color-text-muted)]">
              Pro trial: {daysLeft(plan.trialEndsAt)} day{daysLeft(plan.trialEndsAt) === 1 ? "" : "s"} left (ends{" "}
              {new Date(plan.trialEndsAt).toLocaleDateString()}). After that you keep website &amp; API checks for free;
              nothing you set up is deleted.
            </p>
          )}
          {plan.paidUntil && (
            <p className="text-[14.5px] text-[var(--color-text-muted)]">
              Paid until {new Date(plan.paidUntil).toLocaleDateString()}. Paying again adds a month on top of the days
              left.
            </p>
          )}
          {plan.complimentary && (
            <p className="text-[14.5px] text-[var(--color-text-muted)]">Complimentary: no payment needed.</p>
          )}
        </div>
        {full && (
          <p className="text-[14.5px] text-[var(--color-warning-strong)]">
            You&rsquo;ve used all {plan.maxServices} checks on the Free plan. Upgrade to add more.
          </p>
        )}
        {canPay && (
          <div className="flex flex-wrap items-center gap-3">
            <UpgradeButton label={plan.planId === "pro" ? "Add a month · ₹499" : "Upgrade to Pro · ₹499/month"} />
            <Link to="/plans" className="text-[14.5px] text-[var(--color-accent-strong)] hover:underline">
              Compare plans
            </Link>
          </div>
        )}
        <UpgradeMessage />
      </PanelBody>
    </Panel>
  );
}

/** The made-up Acme Shop that shows every section working: remove it, or bring it back. */
function SampleDataPanel() {
  const [status, setStatus] = useState<SampleDataStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetchSampleData()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  if (!status || !status.available) return null;

  async function toggle() {
    if (status!.on && !window.confirm("Remove the Acme Shop sample data (its services, history, incidents, alerts and status page)? Your own things are not touched.")) {
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      if (status!.on) {
        await removeSampleData();
        setStatus({ ...status!, on: false });
        setMsg({ kind: "ok", text: "Sample data removed. Only your own websites and apps are left." });
      } else {
        await addSampleData();
        setStatus({ ...status!, on: true });
        setMsg({ kind: "ok", text: "Sample data added: Acme Shop now shows up in every section." });
      }
    } catch (err) {
      setMsg({ kind: "error", text: err instanceof Error ? err.message : "That didn't work." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle className="flex items-center gap-2">
          <Sparkles size={19} strokeWidth={1.75} /> Sample data
        </PanelTitle>
        <span className="font-mono text-[14px] text-[var(--color-text-muted)]">{status.on ? "on" : "off"}</span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <p className="text-[15px] text-[var(--color-text-secondary)]">
          <strong className="text-[var(--color-text-primary)]">Acme Shop</strong> is a made-up online store with a
          website, an API, a database and a server. It fills every section (incidents, logs, metrics, traces,
          dependencies, root cause, alerts) with live data, so you can see how everything works before connecting your
          own. It doesn&rsquo;t count towards your plan&rsquo;s limits.
        </p>
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void toggle()} className="self-start">
          {busy ? "Working…" : status.on ? "Remove sample data" : "Add sample data"}
        </Button>
        {msg && <Message kind={msg.kind} text={msg.text} />}
      </PanelBody>
    </Panel>
  );
}

function PasswordPanel() {
  const { replaceToken } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (next !== confirm) {
      setMsg({ kind: "error", text: "The two new passwords don't match." });
      return;
    }
    setBusy(true);
    try {
      const { token } = await changePassword(current, next);
      replaceToken(token);
      setCurrent("");
      setNext("");
      setConfirm("");
      setMsg({ kind: "ok", text: "Password changed. Other devices have been signed out." });
    } catch (err) {
      setMsg({ kind: "error", text: errorText(err, "Could not change the password.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle className="flex items-center gap-2">
          <KeyRound size={19} strokeWidth={1.75} /> Password
        </PanelTitle>
      </PanelHeader>
      <PanelBody>
        <form onSubmit={submit} className="flex max-w-md flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="label-caps text-[var(--color-text-muted)]">Current password</span>
            <input type="password" className={INPUT} value={current} onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password" required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label-caps text-[var(--color-text-muted)]">New password</span>
            <input type="password" className={INPUT} value={next} onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password" minLength={8} maxLength={64} required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label-caps text-[var(--color-text-muted)]">New password again</span>
            <input type="password" className={INPUT} value={confirm} onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password" minLength={8} maxLength={64} required />
          </label>
          <p className="text-[14px] text-[var(--color-text-muted)]">
            8 to 64 characters. Common passwords and passwords found in known data leaks are refused (checked
            privately: the password itself is never sent anywhere).
          </p>
          {msg && <Message kind={msg.kind} text={msg.text} />}
          <Button type="submit" size="sm" variant="primary" disabled={busy} className="self-start">
            Change password
          </Button>
        </form>
      </PanelBody>
    </Panel>
  );
}

function RecoveryCodes({ codes }: { codes: string[] }) {
  function download() {
    const url = URL.createObjectURL(new Blob([
      "Root-Cause Engine recovery codes\nEach code works once. Keep them somewhere safe (not on the same phone).\n\n"
        + codes.join("\n") + "\n",
    ], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "root-cause-engine-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="flex flex-col gap-2 rounded-sm border border-[var(--color-warning)] p-3">
      <p className="text-[14.5px] text-[var(--color-text-primary)]">
        Save these recovery codes now. They are shown only once. If you lose your phone, each one lets you sign in
        one time.
      </p>
      <ul className="grid grid-cols-2 gap-1 font-mono text-[14.5px] text-[var(--color-text-primary)] sm:grid-cols-5">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <Button type="button" size="sm" variant="secondary" onClick={download} className="self-start">
        <Download size={18} strokeWidth={1.75} /> Download codes
      </Button>
    </div>
  );
}

function TwoStepPanel({ account, onChanged }: { account: Account; onChanged: () => void }) {
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true);
    setMsg(null);
    try {
      await action();
    } catch (err) {
      setMsg({ kind: "error", text: errorText(err, fallback) });
    } finally {
      setBusy(false);
    }
  }

  const begin = () =>
    run(async () => {
      const s = await startTwoStep();
      const qr = await QRCode.toDataURL(s.otpauthUrl, { margin: 1, width: 200 });
      setSetup({ secret: s.secret, qr });
      setCodes(null);
    }, "Could not start the setup.");

  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const r = await enableTwoStep(code);
      setCodes(r.recoveryCodes);
      setSetup(null);
      setCode("");
      setMsg({ kind: "ok", text: "Two-step login is on. From now on you'll also need a code to sign in." });
      onChanged();
    }, "That code didn't work.");
  };

  const turnOff = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await disableTwoStep(password, code);
      setPassword("");
      setCode("");
      setCodes(null);
      setMsg({ kind: "ok", text: "Two-step login is off." });
      onChanged();
    }, "Could not turn it off.");
  };

  const regenerate = () =>
    run(async () => {
      const r = await newRecoveryCodes(code);
      setCodes(r.recoveryCodes);
      setCode("");
      onChanged();
    }, "That code didn't work.");

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle className="flex items-center gap-2">
          <ShieldCheck size={19} strokeWidth={1.75} /> Two-step login
        </PanelTitle>
        <span
          className={`font-mono text-[14px] ${account.twoStepEnabled ? "text-[var(--color-healthy-strong)]" : "text-[var(--color-text-muted)]"}`}
        >
          {account.twoStepEnabled ? "on" : "off"}
        </span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <p className="text-[15px] text-[var(--color-text-secondary)]">
          After your password, you also type a 6-digit code from an authenticator app on your phone (Google
          Authenticator, Microsoft Authenticator, Authy or similar, all free). A stolen password alone is then not
          enough to get in.
        </p>

        {!account.twoStepEnabled && !setup && (
          <Button type="button" size="sm" variant="primary" disabled={busy} onClick={() => void begin()} className="self-start">
            Set up two-step login
          </Button>
        )}

        {setup && (
          <form onSubmit={confirm} className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <img src={setup.qr} alt="QR code to scan with your authenticator app" width={200} height={200}
              className="rounded-sm bg-white p-1" />
            <div className="flex flex-1 flex-col gap-2">
              <ol className="list-decimal pl-5 text-[14.5px] text-[var(--color-text-secondary)]">
                <li>In your authenticator app, add an account and scan this QR code.</li>
                <li>
                  Can&rsquo;t scan? Type this key instead:{" "}
                  <code className="break-all font-mono text-[var(--color-text-primary)]">{setup.secret}</code>
                </li>
                <li>Type the 6-digit code the app shows to finish.</li>
              </ol>
              <input className={`${INPUT} max-w-[12rem] font-mono tracking-widest`} value={code}
                onChange={(e) => setCode(e.target.value)} placeholder="123456" inputMode="numeric"
                autoComplete="one-time-code" maxLength={8} required aria-label="Code from the app" />
              <div className="flex gap-2">
                <Button type="submit" size="sm" variant="primary" disabled={busy}>Turn on</Button>
                <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => setSetup(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        )}

        {codes && <RecoveryCodes codes={codes} />}

        {account.twoStepEnabled && !codes && (
          <>
            <p className="text-[14.5px] text-[var(--color-text-muted)]">
              {account.recoveryCodesLeft} recovery {account.recoveryCodesLeft === 1 ? "code" : "codes"} left.
            </p>
            <form onSubmit={turnOff} className="flex max-w-md flex-col gap-2">
              <input className={`${INPUT} font-mono tracking-widest`} value={code} onChange={(e) => setCode(e.target.value)}
                placeholder="Code from your app" autoComplete="one-time-code" maxLength={20} required
                aria-label="Code from your app" />
              <input type="password" className={INPUT} value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password (only to turn it off)" autoComplete="current-password"
                aria-label="Your password" />
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="secondary" disabled={busy || !code}
                  onClick={() => void regenerate()}>
                  New recovery codes
                </Button>
                <Button type="submit" size="sm" variant="secondary" disabled={busy || !password}>
                  Turn off two-step login
                </Button>
              </div>
            </form>
          </>
        )}
        {msg && <Message kind={msg.kind} text={msg.text} />}
      </PanelBody>
    </Panel>
  );
}

function SessionsPanel() {
  const { replaceToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const { token } = await signOutEverywhere();
      replaceToken(token);
      setMsg({ kind: "ok", text: "Every other device and browser has been signed out. You stay signed in here." });
    } catch (err) {
      setMsg({ kind: "error", text: errorText(err, "Could not sign out other devices.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle className="flex items-center gap-2">
          <LogOut size={19} strokeWidth={1.75} /> Signed-in devices
        </PanelTitle>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <p className="text-[15px] text-[var(--color-text-secondary)]">
          Signed in on a computer you don&rsquo;t control any more, or think someone else has your login? Sign out
          everywhere else. Changing your password does this too.
        </p>
        {msg && <Message kind={msg.kind} text={msg.text} />}
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void run()} className="self-start">
          Sign out everywhere else
        </Button>
      </PanelBody>
    </Panel>
  );
}

function DataPanel({ account }: { account: Account }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function exportData() {
    setMsg(null);
    try {
      await downloadMyData();
    } catch (err) {
      setMsg({ kind: "error", text: errorText(err, "Could not download your data.") });
    }
  }

  async function remove(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await deleteAccount(password);
      logout();
      navigate("/", { replace: true });
    } catch (err) {
      setMsg({ kind: "error", text: errorText(err, "Could not delete the account.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle className="flex items-center gap-2">
          <Download size={19} strokeWidth={1.75} /> Your data
        </PanelTitle>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-[15px] text-[var(--color-text-secondary)]">
            Download everything stored about your account (services, connections, incidents and notes, alert channels,
            status pages) as a JSON file. Secrets such as API keys and webhook links are never included.
          </p>
          <Button type="button" size="sm" variant="secondary" onClick={() => void exportData()} className="self-start">
            <Download size={18} strokeWidth={1.75} /> Download my data
          </Button>
        </div>

        {account.role !== "admin" && (
          <form onSubmit={remove} className="flex max-w-md flex-col gap-2 border-t border-[var(--color-border)] pt-4">
            <p className="text-[15px] text-[var(--color-critical-strong)]">
              Delete my account: removes the account and everything in it, for good. This can&rsquo;t be undone.
            </p>
            <input className={INPUT} value={confirmText} onChange={(e) => setConfirmText(e.target.value)}
              placeholder='Type "DELETE" to confirm' aria-label="Type DELETE to confirm" />
            <input type="password" className={INPUT} value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password" autoComplete="current-password" aria-label="Your password" />
            <Button type="submit" size="sm" variant="secondary" disabled={busy || confirmText !== "DELETE" || !password}
              className="self-start">
              <Trash2 size={18} strokeWidth={1.75} /> Delete my account
            </Button>
          </form>
        )}
        {msg && <Message kind={msg.kind} text={msg.text} />}
      </PanelBody>
    </Panel>
  );
}

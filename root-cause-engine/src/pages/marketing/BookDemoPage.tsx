import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { PageHero } from "../../components/marketing/PageHero";
import { FIELD_CLASS, FormField } from "../../components/marketing/FormField";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";

const TEAM_SIZES = ["1–10", "11–50", "51–200", "201–1,000", "1,000+"];

/**
 * Book-a-demo request. Frontend/mock only, as specified — submitting just
 * shows a confirmation state, nothing is sent anywhere. Doesn't sign the
 * visitor in (booking a demo isn't the same as starting a trial), so it
 * stays on the marketing site rather than routing into the app.
 */
export function BookDemoPage() {
  const navigate = useNavigate();
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [teamSize, setTeamSize] = useState(TEAM_SIZES[1]);
  const [message, setMessage] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div>
      <PageHero
        eyebrow="Book a Demo"
        title="See Root-Cause Engine on a real scenario"
        description="Tell us a bit about your team and we'll walk through how an investigation actually works."
      />

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-lg px-5 sm:px-6">
          <AnimatePresence mode="wait" initial={false}>
          {submitted ? (
            <motion.div
              key="confirmation"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <Panel className="flex flex-col items-center gap-3 p-8 text-center">
                <CheckCircle2 size={42} strokeWidth={1.5} className="text-[var(--color-healthy-strong)]" />
                <h2 className="text-[24px] font-medium text-[var(--color-text-primary)]">Request received</h2>
                <p className="max-w-sm text-[19.5px] leading-relaxed text-[var(--color-text-secondary)]">
                  Thanks, {name.split(" ")[0] || "there"}. This is a demo confirmation, but in a real
                  deployment we&rsquo;d follow up at {email || "your email"} shortly.
                </p>
                <Button variant="secondary" size="sm" onClick={() => navigate("/")}>
                  Back to home
                </Button>
              </Panel>
            </motion.div>
          ) : (
            <motion.div
              key="form"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
            <Panel className="p-5 sm:p-6">
              <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                <FormField label="Name" htmlFor="demo-name">
                  <input
                    id="demo-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Lee"
                    className={FIELD_CLASS}
                    autoComplete="name"
                  />
                </FormField>

                <FormField label="Work Email" htmlFor="demo-email">
                  <input
                    id="demo-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className={FIELD_CLASS}
                    autoComplete="email"
                  />
                </FormField>

                <FormField label="Company" htmlFor="demo-company">
                  <input
                    id="demo-company"
                    type="text"
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Acme Inc."
                    className={FIELD_CLASS}
                    autoComplete="organization"
                  />
                </FormField>

                <FormField label="Team Size" htmlFor="demo-team-size">
                  <select
                    id="demo-team-size"
                    value={teamSize}
                    onChange={(e) => setTeamSize(e.target.value)}
                    className={FIELD_CLASS}
                  >
                    {TEAM_SIZES.map((size) => (
                      <option key={size} value={size}>
                        {size} engineers
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Message / Interest" htmlFor="demo-message" hint="Optional">
                  <textarea
                    id="demo-message"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="What are you hoping to solve?"
                    className={`${FIELD_CLASS} h-auto resize-none py-2`}
                  />
                </FormField>

                <Button type="submit" variant="primary" className="mt-1 h-[48px]">
                  Request a Demo
                </Button>
              </form>
            </Panel>
            </motion.div>
          )}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
}

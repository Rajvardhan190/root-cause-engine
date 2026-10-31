import { useNavigate } from "react-router-dom";
import { PageHero } from "../../components/marketing/PageHero";
import { StaggerGroup, StaggerItem } from "../../components/motion/Reveal";
import { Button } from "../../components/ui/Button";
import { Disclosure } from "../../components/ui/Disclosure";

const FAQS: { question: string; answer: string }[] = [
  {
    question: "Do I have to install anything?",
    answer:
      "Not to start. For a website, backend, server or database you just enter addresses, and Root-Cause Engine checks them from the outside. Only an app that wants to report its own numbers needs a few lines of code, which the docs give you ready to copy.",
  },
  {
    question: "How is the root cause determined?",
    answer:
      "By fixed rules, not guesswork. It looks at the parts that were failing around the same time and at who depends on whom. A failing part with nothing failing beneath it is a candidate cause, and the parts above it that failed later are treated as knock-on effects. It then scores how sure it is: higher when the order of failures fits the chain, lower when it contradicts it or when something can't be checked. It is always labeled a best guess, never a certainty.",
  },
  {
    question: "Can I see the raw data?",
    answer:
      "Yes. Every service keeps its full check history: each check's time, result and response time, plus a graph and uptime bars. Logs and request traces your app sends are kept for 7 days.",
  },
  {
    question: "Does it see inside my database?",
    answer:
      "No. It checks that your database accepts connections on its port. It never asks for, or stores, a database password.",
  },
  {
    question: "How do alerts work?",
    answer:
      "Add a Discord, Slack, Telegram or email channel on the Alerts page and press Send test. From then on, when something goes down, one message arrives about 20 seconds later naming the likely cause, what else was affected and a first thing to try. If one failure takes several parts down you still get one message, and a short message follows when it recovers. The same part can't alert the same channel more than once in 5 minutes.",
  },
  {
    question: "Can I share the status with my customers?",
    answer:
      "Yes. Turn on a public status page for a project and share the link. It shows whether the project is up, each part's uptime and recent incidents, and never any addresses or private details. You can switch it off at any time.",
  },
  {
    question: "Is there a free plan?",
    answer:
      "Yes. The Free plan lets you try everything that is live today. See the pricing page for the details.",
  },
  {
    question: "What does the admin console do?",
    answer:
      "Administrators can see platform numbers, manage user accounts (promote, demote, create a password reset code, delete), delete whole projects, run maintenance, and read an audit log of every admin action.",
  },
  {
    question: "Is my data private?",
    answer:
      "Yes. Every account has its own private workspace: nobody else can see your services, incidents, logs or alert channels. API keys are stored only as one-way hashes, passwords are hashed, and there is no tracking or advertising. The privacy page lists exactly what is stored.",
  },
];

/**
 * Resources hub: the FAQ, with a pointer to the full docs. It reuses the same
 * Disclosure component the product's Root Cause page uses.
 */
export function ResourcesPage() {
  const navigate = useNavigate();

  return (
    <div>
      <PageHero
        eyebrow="Resources"
        title="Get up to speed quickly"
        description="Answers to the questions people usually ask first."
      >
        <Button size="md" variant="primary" className="h-10 px-4 text-[20px]" onClick={() => navigate("/docs")}>
          Read the docs
        </Button>
      </PageHero>

      <section className="py-16 sm:py-20">
        <StaggerGroup className="mx-auto flex max-w-2xl flex-col gap-3 px-5 sm:px-6">
          {FAQS.map((faq) => (
            <StaggerItem key={faq.question}>
              <Disclosure title={faq.question}>
                <p className="text-[19.5px] leading-relaxed text-[var(--color-text-secondary)]">{faq.answer}</p>
              </Disclosure>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>
    </div>
  );
}

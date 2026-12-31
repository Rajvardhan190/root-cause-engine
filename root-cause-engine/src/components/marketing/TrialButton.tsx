import { useNavigate } from "react-router-dom";
import { SIGNUPS_OPEN } from "../../lib/features";
import { DemoButton } from "../demo/DemoButton";
import { Button } from "../ui/Button";

/** "Start Free Trial", or the live demo on a demo-only site (see lib/features). */
export function TrialButton({ className }: { className?: string }) {
  const navigate = useNavigate();
  if (!SIGNUPS_OPEN) return <DemoButton variant="primary" className={className} />;
  return (
    <Button size="md" variant="primary" className={className} onClick={() => navigate("/signup")}>
      Start Free Trial
    </Button>
  );
}

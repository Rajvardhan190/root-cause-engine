import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import type { ComponentType } from "react";
import { TAP_SCALE_CARD } from "../../lib/motion";
import { cn } from "../../utils/cn";

interface ActionCardProps {
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  title: string;
  description: string;
  to: string;
  /** Makes the primary action ("Investigate an Incident") visually lead the grid. */
  featured?: boolean;
}

/**
 * One "what would you like to do?" choice on the Home page. Deliberately
 * plain: an icon, a title, one sentence of description, nothing that
 * needs to be read twice. `featured` gives Root Cause investigation a
 * slightly stronger visual weight, consistent with it being the flagship
 * feature everywhere else in the app.
 */
export function ActionCard({ icon: Icon, title, description, to, featured = false }: ActionCardProps) {
  const navigate = useNavigate();

  return (
    <motion.button
      type="button"
      onClick={() => navigate(to)}
      whileHover={{ y: -2 }}
      whileTap={TAP_SCALE_CARD}
      transition={{ duration: 0.16 }}
      className={cn(
        "group panel-interactive flex h-full flex-col items-start gap-3 rounded-md border p-5 text-left transition-colors",
        featured
          ? "border-[var(--color-accent)] bg-[var(--color-accent-muted)] hover:bg-[var(--color-bg-overlay)]"
          : "border-[var(--color-border)] bg-[var(--color-bg-surface)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-bg-raised)]",
      )}
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-sm",
          featured
            ? "bg-[var(--color-accent)] text-black"
            : "bg-[var(--color-bg-raised)] text-[var(--color-text-secondary)]",
        )}
      >
        <Icon size={26} strokeWidth={1.75} />
      </span>

      <span className="flex flex-col gap-1">
        <span className="text-[21px] font-medium text-[var(--color-text-primary)]">{title}</span>
        <span className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
          {description}
        </span>
      </span>

      <span className="mt-auto flex items-center gap-1 pt-1 text-[18px] font-medium text-[var(--color-accent-strong)] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        Open
        <ArrowRight size={20} strokeWidth={2} />
      </span>
    </motion.button>
  );
}

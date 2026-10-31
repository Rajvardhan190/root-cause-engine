import { motion } from "framer-motion";
import { NavLink } from "react-router-dom";
import type { ReactNode } from "react";
import { EASE_OUT } from "../../lib/motion";
import { Logo } from "../ui/Logo";
import { Panel } from "../ui/Panel";

interface AuthCardProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Centered card shell shared by Login and Signup for a consistent, focused layout. */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <div className="flex min-h-[calc(100vh-4rem-1px)] items-center justify-center px-5 py-12 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="w-full max-w-sm"
      >
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <NavLink to="/" aria-label="Root-Cause Engine home">
            <Logo size={33} />
          </NavLink>
          <div>
            <h1 className="text-[28.5px] font-semibold text-[var(--color-text-primary)]">{title}</h1>
            <p className="mt-1 text-[19.5px] text-[var(--color-text-secondary)]">{description}</p>
          </div>
        </div>

        <Panel className="p-5">{children}</Panel>

        {footer && <div className="mt-5 text-center text-[19px] text-[var(--color-text-secondary)]">{footer}</div>}
      </motion.div>
    </div>
  );
}

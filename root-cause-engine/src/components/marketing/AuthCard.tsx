import { NavLink } from "react-router-dom";
import type { ReactNode } from "react";
import { Logo } from "../ui/Logo";

interface AuthCardProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * The shell shared by Log in, Sign up, Forgot password and email
 * verification: one centred session well, the title on its header line, the
 * line under it as a `#` comment, the form inside, and the way out beneath.
 */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <div className="flex min-h-[calc(100vh-130px)] items-center justify-center px-5 py-16">
      <div className="flex w-full max-w-[560px] flex-col gap-6">
        <div className="well">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border-strong)] px-6 py-3">
            <NavLink to="/" aria-label="Root-Cause Engine home" className="w-fit">
              <Logo size={24} />
            </NavLink>
            <span className="text-[14px] text-[var(--color-text-muted)]">root-cause-engine</span>
          </div>
          <div className="flex flex-col gap-2 px-6 pt-7">
            <h1 className="max-w-none text-[36px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[44px]">
              {title}
            </h1>
            <p className="text-[16px] leading-relaxed text-[var(--color-text-muted)]"># {description}</p>
          </div>
          <div className="px-6 pb-7 pt-6">{children}</div>
        </div>
        {footer && <div className="flex flex-wrap items-center justify-center gap-x-2 text-center text-[16px] text-[var(--color-text-secondary)]">{footer}</div>}
      </div>
    </div>
  );
}

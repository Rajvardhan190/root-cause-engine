import { NavLink } from "react-router-dom";
import type { ReactNode } from "react";
import { Logo } from "../ui/Logo";
import { Panel } from "../ui/Panel";

interface AuthCardProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * The shell shared by Log in, Sign up, Forgot password and email
 * verification: the heading and its line set large on the left, the form in
 * one hairline panel on the right (stacked on small screens).
 */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <div className="mx-auto grid min-h-[calc(100vh-72px-1px)] w-full max-w-6xl items-center gap-10 px-5 py-12 sm:px-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16">
      <div className="flex flex-col gap-5">
        <NavLink to="/" aria-label="Root-Cause Engine home" className="w-fit">
          <Logo size={33} />
        </NavLink>
        <h1 className="max-w-none text-[48px] font-medium leading-[1.02] tracking-[-0.03em] text-[var(--color-text-primary)] sm:text-[64px]">
          {title}
        </h1>
        <p className="max-w-[40ch] text-[21px] leading-relaxed text-[var(--color-text-secondary)]">{description}</p>
        {footer && <div className="text-[19px] text-[var(--color-text-secondary)]">{footer}</div>}
      </div>

      <Panel className="w-full p-6 sm:p-7">{children}</Panel>
    </div>
  );
}

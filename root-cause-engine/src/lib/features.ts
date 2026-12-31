/**
 * Whether visitors can create accounts. Set VITE_SIGNUP_ENABLED=false when building a demo-only site:
 * every "Start free trial" becomes "Explore the live demo". The server has its own switch
 * (SIGNUP_ENABLED), which is what really refuses new accounts.
 */
export const SIGNUPS_OPEN = import.meta.env.VITE_SIGNUP_ENABLED !== "false";

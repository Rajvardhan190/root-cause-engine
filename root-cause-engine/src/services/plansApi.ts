import { apiGet } from "../lib/api";

export interface Plan {
  id: string;
  name: string;
  tagline: string;
  price: string;
  period: string | null;
  cta: string;
  ctaTo: string;
  featured: boolean;
  /** True when the plan can be bought online (shows the Razorpay flow). */
  purchasable: boolean;
  features: string[];
}

/** Data-access layer for pricing plans — backed by `/api/plans` (public). */
export async function fetchPlans(): Promise<Plan[]> {
  return apiGet<Plan[]>("/plans");
}

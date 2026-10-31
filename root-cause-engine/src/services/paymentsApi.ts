import { apiGet, apiPost } from "../lib/api";

/**
 * Razorpay payment flow. The server decides the amount and is the only one
 * that can confirm a payment (it checks Razorpay's signature); the browser
 * just opens Razorpay's hosted Checkout popup, so card details never touch
 * this app.
 */

interface RazorpayOrder {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  planName: string;
}

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: { name?: string; email?: string };
  theme?: { color: string };
  handler: (response: RazorpaySuccess) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (response: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

function loadCheckoutScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function fetchMyPlanId(): Promise<string> {
  const result = await apiGet<{ planId: string }>("/payments/plan");
  return result.planId;
}

/** One of the signed-in account's paid payments (newest first). */
export interface PaymentHistoryRow {
  paidAt: string;
  planId: string;
  amountPaise: number;
  currency: string;
  paymentId: string | null;
}

export const fetchPaymentHistory = () => apiGet<PaymentHistoryRow[]>("/payments/history");

export interface PayResult {
  status: "paid" | "cancelled";
  planId?: string;
}

/** Opens Razorpay Checkout for a plan. Resolves when paid or dismissed; throws on failure. */
export async function payForPlan(
  planId: string,
  prefill: { name?: string; email?: string },
): Promise<PayResult> {
  const loaded = await loadCheckoutScript();
  if (!loaded || !window.Razorpay) {
    throw new Error("Could not load the payment window. Check your internet connection.");
  }

  const order = await apiPost<RazorpayOrder>("/payments/order", { planId });
  const Razorpay = window.Razorpay;

  return new Promise<PayResult>((resolve, reject) => {
    const checkout = new Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "Root Cause Engine",
      description: `${order.planName} plan`,
      order_id: order.orderId,
      prefill,
      theme: { color: "#00e5ff" },
      handler: (response) => {
        apiPost<{ planId: string }>("/payments/verify", {
          orderId: response.razorpay_order_id,
          paymentId: response.razorpay_payment_id,
          signature: response.razorpay_signature,
        })
          .then((verified) => resolve({ status: "paid", planId: verified.planId }))
          .catch(reject);
      },
      modal: { ondismiss: () => resolve({ status: "cancelled" }) },
    });
    checkout.on("payment.failed", (response) => {
      reject(new Error(response.error?.description ?? "The payment failed. You were not charged."));
    });
    checkout.open();
  });
}

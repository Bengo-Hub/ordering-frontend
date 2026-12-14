"use client";

import {
  storefrontName,
  useBrandConfig,
  type BrandConfig,
  type CheckoutPolicies,
} from "@/hooks/use-brand";
import type { CheckoutConsentPayload } from "@/lib/api/cart-api";

// Codevertex's general policies, used when the business has none of its own (the backend sends
// the same fallback; these cover the moment before the tenant config loads).
const ACCOUNTS_URL = (
  process.env.NEXT_PUBLIC_AUTH_UI_URL || "https://accounts.codevertexafrica.com"
).replace(/\/$/, "");
const FALLBACK_POLICIES: CheckoutPolicies = {
  termsUrl: `${ACCOUNTS_URL}/terms-of-service`,
  privacyUrl: `${ACCOUNTS_URL}/privacy`,
  owner: "codevertex",
};

/** The policies the checkout line shows: the business's own first, Codevertex's as fallback. */
export function checkoutPolicies(config: BrandConfig | undefined): CheckoutPolicies {
  return config?.policies ?? FALLBACK_POLICIES;
}

/** What placing the order accepts, sent with the checkout request. */
export function checkoutConsent(config: BrandConfig | undefined): CheckoutConsentPayload {
  const p = checkoutPolicies(config);
  return { termsUrl: p.termsUrl, privacyUrl: p.privacyUrl, policyOwner: p.owner };
}

/** "By placing this order you agree to {business}'s Terms and Privacy policy." Shown right above
 *  the Place order control; placing the order records the acceptance and turns on order updates
 *  and offers, which the customer can switch off at any time. */
export function CheckoutConsentLine() {
  const { data: config } = useBrandConfig();
  const p = checkoutPolicies(config);
  const owner = p.owner === "tenant" ? (storefrontName(config) ?? "the business") : "Codevertex";
  const link = "underline underline-offset-2 hover:text-foreground";
  return (
    <p className="text-center text-xs text-muted-foreground">
      By placing this order you agree to {owner}&apos;s{" "}
      <a href={p.termsUrl} target="_blank" rel="noopener noreferrer" className={link}>
        Terms
      </a>{" "}
      and{" "}
      <a href={p.privacyUrl} target="_blank" rel="noopener noreferrer" className={link}>
        Privacy policy
      </a>
      , and to get order updates and offers by email, SMS and WhatsApp. You can opt out at any time.
    </p>
  );
}

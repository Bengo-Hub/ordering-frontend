import { api } from "./base";

// ─── Types ───────────────────────────────────────────────────────────

export interface FeeBreakdown {
  item_total: number;
  discount: number;
  packaging_fee: number;
  subtotal: number;
  small_order_fee: number;
  service_fee: number;
  delivery_fee: number;
  delivery_discount: number;
  tax_total: number;
  grand_total: number;
}

/** A selected modifier option on a checkout line — one entry per option, matching
 *  ordering-backend's CartItemModifierDTO wire shape exactly. */
export interface CheckoutItemModifier {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  priceAdjustment: number;
}

export interface CheckoutRequest {
  outletId: string;
  fulfillmentType: "delivery" | "pickup" | "schedule";
  items: {
    inventorySku: string;
    name: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    metadata?: Record<string, unknown>;
    modifiers?: CheckoutItemModifier[];
  }[];
  deliveryAddressId?: string;
  /** A pin picked on the map (used when no saved address is chosen). */
  deliveryAddress?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryPlaceName?: string;
  deliveryNotes?: string;
  promoCode?: string;
  orderNotes?: string;
  requestUtensils?: boolean;
  scheduledAt?: string;
  idempotencyKey?: string;
  contactEmail?: string;
  contactName?: string;
  contactPhone?: string;
  paymentMethod?: string;
  /** Manual M-Pesa ("mpesa_manual"): the code from the customer's payment to the outlet. */
  mpesaCode?: string;
  /** The terms line shown above Place order; placing the order accepts it. */
  consent?: CheckoutConsentPayload;
}

/** "By placing this order you agree to {business}'s Terms and Privacy policy": the links shown
 *  and whose policy they are. The backend records it and passes it to the CRM. */
export interface CheckoutConsentPayload {
  termsUrl: string;
  privacyUrl: string;
  policyOwner: "tenant" | "codevertex";
}

// ─── API Functions ───────────────────────────────────────────────────

export async function getCartSummary(
  slug: string,
  outletId: string,
  fulfillmentType = "delivery",
): Promise<FeeBreakdown> {
  const res = await api.get(`${slug}/cart/fee-breakdown`, {
    params: { outlet_id: outletId, fulfillment_type: fulfillmentType },
  });
  return res.data;
}

export async function getFeeBreakdown(
  slug: string,
  outletId: string,
  fulfillmentType = "delivery",
  sessionId?: string,
  pin?: { lat: number; lng: number } | null,
): Promise<FeeBreakdown> {
  const params: Record<string, string> = { outlet_id: outletId, fulfillment_type: fulfillmentType };
  if (sessionId) params.session_id = sessionId;
  // The delivery fee is priced by logistics for this pin; without one it stays 0.
  if (pin) {
    params.lat = String(pin.lat);
    params.lng = String(pin.lng);
  }
  const res = await api.get(`${slug}/cart/fee-breakdown`, { params });
  return res.data;
}

export interface CheckoutResponse {
  orderId: string;
  orderNumber?: string;
  paymentIntentId: string;
  initiateUrl: string;
  amount: number;
  currency: string;
  paymentMethod?: string;
  paymentError?: string;
}

export async function checkout(slug: string, data: CheckoutRequest): Promise<CheckoutResponse> {
  const res = await api.post(`${slug}/checkout`, data);
  const raw = res.data;
  // Backend returns full Order object — normalize to CheckoutResponse
  return {
    orderId: raw.orderId ?? raw.id ?? "",
    orderNumber: raw.orderNumber ?? raw.order_number,
    paymentIntentId: raw.paymentIntentId ?? raw.payment_intent_id ?? "",
    initiateUrl: raw.initiateUrl ?? raw.initiate_url ?? "",
    amount: raw.amount ?? raw.grandTotal ?? 0,
    currency: raw.currency ?? "KES",
    paymentMethod: raw.paymentMethod ?? raw.payment_method,
    paymentError: raw.paymentError ?? raw.payment_error,
  };
}

// ─── Guest Checkout ─────────────────────────────────────────────────

export interface GuestCheckoutRequest {
  outletId: string;
  sessionId: string;
  contactEmail?: string;
  contactPhone?: string;
  contactName?: string;
  items: {
    inventorySku: string;
    name: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    metadata?: Record<string, unknown>;
    modifiers?: CheckoutItemModifier[];
  }[];
  fulfillmentType: "delivery" | "pickup" | "schedule";
  deliveryAddress?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryPlaceName?: string;
  deliveryNotes?: string;
  scheduledAt?: string;
  idempotencyKey?: string;
  paymentMethod?: string;
  mpesaCode?: string;
  orderNotes?: string;
  requestUtensils?: boolean;
  consent?: CheckoutConsentPayload;
}

export async function guestCheckout(
  slug: string,
  data: GuestCheckoutRequest,
): Promise<CheckoutResponse> {
  const res = await api.post(`${slug}/checkout/guest`, data);
  const raw = res.data;
  return {
    orderId: raw.orderId ?? raw.id ?? "",
    orderNumber: raw.orderNumber ?? raw.order_number,
    paymentIntentId: raw.paymentIntentId ?? raw.payment_intent_id ?? "",
    initiateUrl: raw.initiateUrl ?? raw.initiate_url ?? "",
    amount: raw.amount ?? raw.grandTotal ?? 0,
    currency: raw.currency ?? "KES",
    paymentMethod: raw.paymentMethod ?? raw.payment_method,
    paymentError: raw.paymentError ?? raw.payment_error,
  };
}

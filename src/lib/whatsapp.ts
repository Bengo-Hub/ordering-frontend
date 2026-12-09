/**
 * WhatsApp links for the storefront. "Buy via WhatsApp" is an extra channel next to the cart:
 * it opens a chat with the store, prefilled with the product, its price and link. Orders placed
 * through the cart are unaffected.
 */

/** A phone number in the digits-only international form wa.me needs (07xx / 01xx to 2547xx). */
export function whatsappNumber(phone: string | null | undefined): string | null {
  const d = (phone ?? "").replace(/\D/g, "");
  if (d.length < 9) return null;
  if (d.startsWith("0") && d.length === 10) return `254${d.slice(1)}`;
  if (/^[17]\d{8}$/.test(d)) return `254${d}`;
  return d;
}

export interface WhatsAppOrder {
  phone: string | null | undefined;
  productName: string;
  priceLabel: string;
  productUrl: string;
}

/** wa.me link with the order message prefilled, or null without a usable number. */
export function whatsappOrderUrl(order: WhatsAppOrder): string | null {
  const n = whatsappNumber(order.phone);
  if (!n) return null;
  const text = `Hi, I would like to order ${order.productName} (${order.priceLabel}). ${order.productUrl}`;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

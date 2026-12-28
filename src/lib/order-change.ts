import type { Order } from "@/lib/api/orders";

/** A line taken off or added when the outlet changed a placed order for the customer. */
interface ChangedLine {
  name: string;
  quantity: number;
}

/** One entry of metadata.item_changes as ordering-backend sends it to the customer. */
interface ItemChange {
  removed?: ChangedLine[];
  added?: ChangedLine[];
  settlement?: { kind?: string; amount?: number; status?: string };
}

/** What the customer reads about the last change of their order. */
export interface OrderChangeView {
  removed: string;
  added: string;
  /** What happened to the difference in price, "" when there was none or it is still to pay. */
  money: string;
}

const lines = (list: ChangedLine[] | undefined) =>
  (list ?? []).map((l) => `${l.quantity} x ${l.name}`).join(", ");

const amountText = (order: Order, amount: number) =>
  `${order.currency ?? "KES"} ${amount.toLocaleString()}`;

/** Only "refunded" means the customer has the money, so nothing else may say so. */
function refundText(order: Order, amount: number, status: string | undefined): string {
  const sum = amountText(order, amount);
  if (status === "refunded") return `${sum} was refunded to you.`;
  if (status === "processing") return `Your refund of ${sum} is on its way.`;
  return `You get ${sum} back. The outlet is arranging it.`;
}

/** The last change of the order, or null when its items never changed. */
export function lastOrderChange(order: Order): OrderChangeView | null {
  const changes = order.metadata?.item_changes;
  const last = Array.isArray(changes) ? (changes.at(-1) as ItemChange | undefined) : undefined;
  if (!last) return null;
  const { kind, amount = 0, status } = last.settlement ?? {};
  let money = "";
  if (kind === "refund") money = refundText(order, amount, status);
  if (kind === "store_credit")
    money =
      status === "refunded"
        ? `${amountText(order, amount)} was added to your store credit.`
        : `You get ${amountText(order, amount)} as store credit. The outlet is arranging it.`;
  if (kind === "collect" && status === "paid")
    money = `You paid the difference of ${amountText(order, amount)}.`;
  return { removed: lines(last.removed), added: lines(last.added), money };
}

/** Where the refund of a cancelled order stands, or "" when there is nothing to refund. */
export function orderRefundText(order: Order): string {
  const { refund_status: status, refund_parts: parts } = order.metadata ?? {};
  if (typeof status !== "string" || !Array.isArray(parts)) return "";
  const amount = (parts as { amount?: number }[]).reduce((sum, p) => sum + (p.amount ?? 0), 0);
  return amount > 0 ? refundText(order, amount, status) : "";
}

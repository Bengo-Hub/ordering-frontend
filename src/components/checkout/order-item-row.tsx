import { CartLineChoices } from "@/components/cart/cart-line-choices";
import type { CartItem } from "@/store/cart";

export function OrderItemRow({ item }: { item: CartItem }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
          {item.quantity}
        </span>
        <div className="min-w-0">
          <span className="text-sm">{item.name}</span>
          <CartLineChoices choices={item.modifiers} />
        </div>
      </div>
      <span className="shrink-0 text-sm font-medium">KES {item.total.toLocaleString()}</span>
    </div>
  );
}

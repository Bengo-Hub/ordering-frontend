import { orderLineDetails, type OrderLineView } from "@/lib/order-line";
import { cn } from "@/lib/utils";

/** The variant and choices of an order line, each on its own line under the name. Renders nothing
 *  when there are none. */
export function OrderLineDetails({
  line,
  className,
}: {
  line: Pick<OrderLineView, "variantLabel" | "modifiers">;
  className?: string;
}) {
  return orderLineDetails(line).map((text) => (
    <span
      key={text}
      className={cn("block break-words text-xs font-normal text-muted-foreground", className)}
    >
      {text}
    </span>
  ));
}

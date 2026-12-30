import { formatCurrency } from "@bengo-hub/shared-ui-lib";

import { cartChoiceLines, type CartChoiceGroup } from "@/lib/menu-choices";
import { cn } from "@/lib/utils";

/** What the customer chose on a cart line, one line per kind. Renders nothing when there is none. */
export function CartLineChoices({
  choices,
  className,
}: {
  choices: CartChoiceGroup[] | undefined;
  className?: string;
}) {
  const lines = cartChoiceLines(choices, formatCurrency);
  if (lines.length === 0) return null;
  return (
    <div className={cn("space-y-0.5 text-xs text-muted-foreground", className)}>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

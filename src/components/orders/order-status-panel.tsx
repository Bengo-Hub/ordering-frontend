"use client";

import {
  ArrowLeftRight,
  Bike,
  CalendarClock,
  Hourglass,
  KeyRound,
  ShieldCheck,
  Undo2,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import type { Order } from "@/lib/api/orders";
import { formatDateTime } from "@/lib/datetime";
import { lastOrderChange, orderRefundText } from "@/lib/order-change";
import { isDeliveryFulfillment, RIDER_PROGRESS } from "@/lib/order-timeline";

/**
 * OrderStatusPanel shows the customer what they need while the order is on its way: the delivery
 * code to give the rider at the door (or the collection code to show at the counter for pickup),
 * what the rider is doing, a pending manual M-Pesa check, the promised time of a scheduled order,
 * the last change of the items and any refund. Renders nothing when none applies.
 */
export function OrderStatusPanel({ order }: { order: Order }) {
  const meta = order.metadata ?? {};
  const delivery = isDeliveryFulfillment(order.fulfillmentType);
  const finished = ["delivered", "completed", "cancelled", "refunded", "failed"].includes(
    order.status,
  );
  const riderProgress = RIDER_PROGRESS[String(meta.delivery_status ?? "")];
  const awaitingMpesaCheck =
    meta.payment_channel === "mpesa_manual" && order.paymentStatus !== "paid";
  // Delivery: the rider's proof-of-delivery code. Pickup: the code the counter asks for at handover.
  const pickup = order.fulfillmentType === "pickup";
  const showCode = (delivery || pickup) && !finished && !!order.podCode;
  const scheduledFor = order.scheduledFor;
  // Placed and paid (or pay-later) but the outlet has not accepted it yet (manual acceptance).
  const payLater =
    /cod|cash/i.test(order.paymentMethod ?? "") || meta.payment_channel === "mpesa_manual";
  const awaitingAcceptance =
    order.status === "pending" && (order.paymentStatus === "paid" || payLater);
  const change = lastOrderChange(order);
  const refund = orderRefundText(order);

  if (
    !change &&
    !refund &&
    !showCode &&
    !riderProgress &&
    !awaitingMpesaCheck &&
    !awaitingAcceptance &&
    !(scheduledFor && !finished)
  )
    return null;

  return (
    <Card>
      <CardContent className="space-y-3 py-4">
        {awaitingAcceptance && (
          <p className="flex items-start gap-2 text-sm">
            <Hourglass className="mt-0.5 size-4 text-primary" />
            <span>
              Your order has been sent. We will let you know as soon as the outlet accepts it.
            </span>
          </p>
        )}
        {change && (
          <div className="flex items-start gap-2 text-sm">
            <ArrowLeftRight className="mt-0.5 size-4 shrink-0 text-primary" />
            <div>
              <p className="font-medium">Your order was changed</p>
              {change.removed && (
                <p className="text-muted-foreground">Taken off: {change.removed}</p>
              )}
              {change.added && <p className="text-muted-foreground">Added: {change.added}</p>}
              {change.money && <p>{change.money}</p>}
            </div>
          </div>
        )}
        {refund && (
          <p className="flex items-start gap-2 text-sm">
            <Undo2 className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>{refund}</span>
          </p>
        )}
        {scheduledFor && !finished && (
          <p className="flex items-center gap-2 text-sm">
            <CalendarClock className="size-4 text-primary" />
            Scheduled for{" "}
            <span className="font-semibold">
              {formatDateTime(scheduledFor, {
                weekday: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </p>
        )}
        {awaitingMpesaCheck && (
          <p className="flex items-start gap-2 text-sm">
            <ShieldCheck className="mt-0.5 size-4 text-amber-600" />
            <span>
              We are confirming your M-Pesa payment
              {typeof meta.mpesa_code === "string" ? ` (${meta.mpesa_code})` : ""}. Your order is
              being prepared in the meantime.
            </span>
          </p>
        )}
        {delivery && riderProgress && !finished && (
          <p className="flex items-center gap-2 text-sm">
            <Bike className="size-4 text-primary" />
            {riderProgress}
          </p>
        )}
        {showCode && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-primary" />
              <div>
                <p className="text-sm font-medium">
                  {delivery ? "Delivery code" : "Collection code"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {delivery
                    ? "Give this code to the rider when you receive your order."
                    : "Show this code at the counter when you collect your order."}
                </p>
              </div>
            </div>
            <span className="font-mono text-2xl font-bold tracking-[0.3em] text-foreground">
              {order.podCode}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

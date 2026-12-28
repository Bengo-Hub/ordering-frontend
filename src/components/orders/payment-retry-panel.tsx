"use client";

import { AlertCircle, CreditCard, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { TreasuryPaymentModal } from "@/components/checkout/treasury-payment-modal";
import { Button } from "@/components/ui/button";
import { useRetryOrderPayment } from "@/hooks/use-orders";
import { apiErrorMessage } from "@/lib/api/error-message";
import type { Order, PaymentRetryResult } from "@/lib/api/orders";
import { isDeliveryFulfillment } from "@/lib/order-timeline";
import { canRetryPayment, formatTimeLeft, retryMsLeft } from "@/lib/payment-retry";
import { toast } from "@/lib/toast";
import { serviceUrl } from "@/lib/service-urls";

const TREASURY_API_URL = serviceUrl("treasury");

/**
 * What the customer still has to pay online; renders nothing when that is nothing.
 *
 * "Payment not completed": an online-payment order that is still unpaid. While the retry window is
 * open the customer can pay again and pick a gateway (the shared treasury payment modal); the
 * order keeps its stock until the window closes, then it is cancelled.
 *
 * "Balance to pay": a paid order whose items were changed to dearer ones. It has no deadline,
 * because the rider or the counter takes what is still open at hand-over.
 */
export function PaymentRetryPanel({
  order,
  orgSlug,
  guest,
  sessionId,
  autoOpen,
  onPaid,
}: {
  order: Order;
  orgSlug: string;
  /** Use the public guest route (order page opened from an email or after guest checkout). */
  guest?: boolean | undefined;
  sessionId?: string | undefined;
  /** Start the retry straight away (email "Pay now" link with ?pay=1). */
  autoOpen?: boolean | undefined;
  onPaid?: (() => void) | undefined;
}) {
  const info = order.paymentRetry;
  const balance = order.balanceDue ?? 0;
  const [now, setNow] = useState(() => Date.now());
  const [intent, setIntent] = useState<PaymentRetryResult | null>(null);
  // One-shot guard for the auto start; a ref, because nothing renders from it.
  const autoStarted = useRef(false);
  const retry = useRetryOrderPayment({ guest, sessionId });

  const inWindow = canRetryPayment(info, now);
  const open = inWindow || balance > 0;
  useEffect(() => {
    if (!inWindow) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [inWindow]);

  const start = () => {
    retry.mutate(order.id, {
      onSuccess: (result) => setIntent(result),
      onError: async (err) =>
        toast.error(await apiErrorMessage(err, "Could not start the payment")),
    });
  };

  useEffect(() => {
    if (autoOpen && open && !autoStarted.current) {
      autoStarted.current = true;
      start();
    }
    // start is stable enough for a one-shot auto start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen, open]);

  // The payment dialog stays until the customer closes it, also when the order turns paid meanwhile.
  if (!info && balance <= 0 && !intent) return null;

  const amount = intent?.amount ?? (balance > 0 ? balance : order.grandTotal);
  const currency = intent?.currency ?? order.currency ?? "KES";
  const left = formatTimeLeft(retryMsLeft(info, now));
  const payTenant = order.tenantId || orgSlug;
  const initiateUrl =
    intent?.initiateUrl ||
    (intent
      ? `${TREASURY_API_URL}/api/v1/pay/${encodeURIComponent(payTenant)}/intents/${intent.paymentIntentId}/initiate`
      : "");

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600" />
        <div className="flex-1">
          <p className="text-sm font-semibold text-amber-900">
            {info ? "Payment not completed" : "Balance to pay"}
          </p>
          {!info ? (
            <p className="text-xs text-amber-800">
              Your order was changed and now costs more. Pay the rest here, or{" "}
              {isDeliveryFulfillment(order.fulfillmentType)
                ? "to the rider when it arrives."
                : "at the counter when you collect it."}
            </p>
          ) : open ? (
            <p className="text-xs text-amber-800">
              Your order is held for you. Complete the payment within{" "}
              <span className="font-semibold tabular-nums">{left}</span> or it will be cancelled.
            </p>
          ) : (
            <p className="text-xs text-amber-800">
              The time to complete this payment has passed. The order will be cancelled shortly.
            </p>
          )}
          {info?.lastFailureReason && (
            <p className="mt-1 text-xs text-amber-700">Last attempt: {info.lastFailureReason}</p>
          )}
        </div>
      </div>
      {open && (
        <Button type="button" className="w-full gap-2" onClick={start} disabled={retry.isPending}>
          {retry.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : info ? (
            <RefreshCw className="size-4" />
          ) : (
            <CreditCard className="size-4" />
          )}
          {info ? "Retry payment" : "Pay the balance"} ({currency} {amount.toLocaleString()})
        </Button>
      )}

      <TreasuryPaymentModal
        open={!!intent}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setIntent(null);
            onPaid?.();
          }
        }}
        paymentIntentId={intent?.paymentIntentId ?? ""}
        initiateUrl={initiateUrl}
        tenantSlug={orgSlug}
        amount={amount}
        currency={currency}
        description={`Order ${order.orderNumber}`}
        referenceId={order.id}
        referenceType="order"
        onPaymentConfirmed={() => {
          setIntent(null);
          onPaid?.();
        }}
      />
    </div>
  );
}

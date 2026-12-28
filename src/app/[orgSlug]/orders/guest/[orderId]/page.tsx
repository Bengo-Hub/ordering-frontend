"use client";

import { CheckCircle2, Clock, CreditCard, Loader2, Star } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { SiteShell } from "@/components/layout/site-shell";
import { TreasuryPaymentModal } from "@/components/checkout/treasury-payment-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getGuestOrder, rateGuestOrder, type Order } from "@/lib/api/orders";
import { CancelOrderControl } from "@/components/orders/cancel-order-control";
import { OrderDestinationCard } from "@/components/orders/order-destination-card";
import { GoogleReviewCta } from "@/components/orders/google-review-cta";
import { OrderStatusPanel } from "@/components/orders/order-status-panel";
import { PaymentRetryPanel } from "@/components/orders/payment-retry-panel";
import { isDeliveryFulfillment, timelineFor, timelineIndex } from "@/lib/order-timeline";
import { formatDateTime } from "@/lib/datetime";
import { orgRoute } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { OrderLineDetails } from "@/components/orders/order-line-details";
import { useOrgSlug } from "@/providers/org-slug-provider";
import { serviceUrl } from "@/lib/service-urls";
import { SaveDetailsCard } from "@/components/checkout/save-details-card";
import type { SavedGuestDetails } from "@/lib/guest-details";
import { useAuthStore } from "@/store/auth";

/** The details a guest order was placed with, for the "Save my details" card. */
function guestDetailsFromOrder(order: Order): SavedGuestDetails {
  const meta = order.metadata ?? {};
  const text = (key: string) => (typeof meta[key] === "string" ? (meta[key] as string).trim() : "");
  const details: SavedGuestDetails = {
    name: text("contactName"),
    phone: text("contactPhone"),
    email: text("contactEmail"),
  };
  if (order.deliveryAddress && order.deliveryLat != null && order.deliveryLng != null) {
    details.address = {
      address: order.deliveryAddress,
      lat: order.deliveryLat,
      lng: order.deliveryLng,
    };
  }
  return details;
}

const TREASURY_API_URL = serviceUrl("treasury");

function statusVariant(status: string): "default" | "soft" | "outline" {
  if (["delivered", "completed"].includes(status)) return "default";
  if (["cancelled", "failed"].includes(status)) return "outline";
  return "soft";
}

function StarSelector({
  value,
  onChange,
  label,
  idPrefix,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
  idPrefix: string;
}) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-foreground">{label}</span>
      <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => {
          const active = (hover || value) >= n;
          return (
            <button
              key={`${idPrefix}-${n}`}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              onClick={() => onChange(n)}
              onMouseEnter={() => setHover(n)}
              onMouseLeave={() => setHover(0)}
              onFocus={() => setHover(n)}
              onBlur={() => setHover(0)}
              className="rounded p-0.5 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-emphasis/40"
            >
              <Star
                className={cn(
                  "size-7",
                  active ? "fill-amber-400 text-amber-400" : "text-muted-foreground",
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StarRow({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(
            "size-6",
            rating >= n ? "fill-amber-400 text-amber-400" : "text-muted-foreground",
          )}
        />
      ))}
    </div>
  );
}

function RateOrderCard({
  order,
  orgSlug,
  orderId,
  queryKey,
  autoOpen,
}: {
  order: Order;
  orgSlug: string;
  orderId: string;
  queryKey: (string | undefined)[];
  autoOpen: boolean;
}) {
  const queryClient = useQueryClient();
  const cardRef = useRef<HTMLDivElement>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [riderRating, setRiderRating] = useState(0);
  const [riderComment, setRiderComment] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const hasRider = !!order.riderName || !!order.dropoff;
  const alreadyRated = order.rating != null && order.rating > 0;

  useEffect(() => {
    if (autoOpen && !alreadyRated) {
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [autoOpen, alreadyRated]);

  const mutation = useMutation({
    mutationFn: () => {
      const body: {
        rating: number;
        comment?: string;
        riderRating?: number;
        riderComment?: string;
      } = {
        rating,
      };
      const trimmedComment = comment.trim();
      if (trimmedComment) body.comment = trimmedComment;
      if (hasRider && riderRating > 0) {
        body.riderRating = riderRating;
        const trimmedRiderComment = riderComment.trim();
        if (trimmedRiderComment) body.riderComment = trimmedRiderComment;
      }
      return rateGuestOrder(orgSlug, orderId, body);
    },
    onSuccess: () => {
      setSubmitted(true);
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  if (alreadyRated) {
    return (
      <Card ref={cardRef}>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Your Rating</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">You rated this order</p>
          <StarRow rating={order.rating ?? 0} />
          {order.ratingComment && (
            <p className="text-sm text-foreground">&ldquo;{order.ratingComment}&rdquo;</p>
          )}
          <GoogleReviewCta orgSlug={orgSlug} className="mt-3" />
        </CardContent>
      </Card>
    );
  }

  if (submitted) {
    return (
      <Card ref={cardRef}>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Thank you!</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Thanks for rating your order. We appreciate your feedback.
          </p>
          <GoogleReviewCta orgSlug={orgSlug} className="mt-3" />
        </CardContent>
      </Card>
    );
  }

  const errMessage =
    mutation.error instanceof Error
      ? mutation.error.message
      : "Something went wrong. Please try again.";

  return (
    <Card ref={cardRef} className={cn(autoOpen && "ring-2 ring-brand-emphasis/40")}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Rate your order</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <StarSelector
          value={rating}
          onChange={setRating}
          label="How was your order?"
          idPrefix="order"
        />
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Tell us more (optional)"
          rows={2}
          className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-emphasis/40"
        />

        {hasRider && (
          <>
            <StarSelector
              value={riderRating}
              onChange={setRiderRating}
              label="Rate your rider"
              idPrefix="rider"
            />
            <textarea
              value={riderComment}
              onChange={(e) => setRiderComment(e.target.value)}
              placeholder="How was the delivery? (optional)"
              rows={2}
              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-emphasis/40"
            />
          </>
        )}

        {mutation.isError && <p className="text-sm text-destructive">{errMessage}</p>}

        <Button
          type="button"
          onClick={() => mutation.mutate()}
          disabled={rating < 1 || mutation.isPending}
          className="gap-2"
        >
          {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
          Submit Rating
        </Button>
        <GoogleReviewCta orgSlug={orgSlug} variant="secondary" />
      </CardContent>
    </Card>
  );
}

function GuestOrderContent() {
  const orgSlug = useOrgSlug();
  const params = useParams<{ orderId: string }>();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const orderId = params.orderId;
  const sessionId = searchParams.get("session_id") ?? "";
  const autoOpenRating = searchParams.get("rate") === "1";
  const autoOpenPay = searchParams.get("pay") === "1";
  const authStatus = useAuthStore((s) => s.status);

  const queryKey = ["guest-order", orderId, sessionId];
  const {
    data: order,
    isLoading,
    isError,
  } = useQuery({
    queryKey,
    queryFn: () => getGuestOrder(orgSlug, orderId, sessionId),
    enabled: !!orderId,
    staleTime: 30_000,
    retry: 1,
    // The guest follows the order here: status, item changes and what is left to pay.
    refetchInterval: (query) =>
      !query.state.data ||
      ["delivered", "completed", "cancelled", "failed"].includes(query.state.data.status)
        ? false
        : 20_000,
  });

  // "Payable" = a pending, unpaid order that has a payment intent we can drive
  // through the treasury pay flow (Paystack / M-Pesa). COD / pay-on-delivery
  // orders also get a payable intent, so they can be paid early from here too.
  // Online-payment orders still waiting for their money carry paymentRetry; the retry panel
  // handles them (time left, pay again with any gateway). Pay Now stays for other payable orders.
  const awaitingRetry = !!order?.paymentRetry;
  const isPayable =
    !!order &&
    !awaitingRetry &&
    order.status === "pending" &&
    order.paymentStatus !== "paid" &&
    order.paymentStatus !== "completed" &&
    !!order.paymentIntentId;

  const [payOpen, setPayOpen] = useState(false);
  const [autoOpened, setAutoOpened] = useState(false);

  // Auto-open the Pay Now modal once when the email deep-link carries ?pay=1 (set during render
  // when the order turns payable, not in an effect).
  if (autoOpenPay && isPayable && !autoOpened) {
    setAutoOpened(true);
    setPayOpen(true);
  }

  // Construct the treasury initiate URL — same shape the backend embeds in the
  // checkout result: {treasuryApi}/api/v1/pay/{tenant}/intents/{intentId}/initiate.
  // The treasury pay route accepts either the tenant UUID or slug; prefer the
  // order's tenantId (matches the backend exactly) and fall back to orgSlug.
  const payTenant = order?.tenantId || orgSlug;
  const initiateUrl = order?.paymentIntentId
    ? `${TREASURY_API_URL}/api/v1/pay/${encodeURIComponent(payTenant)}/intents/${order.paymentIntentId}/initiate`
    : "";

  const refetchOrder = () => {
    void queryClient.invalidateQueries({ queryKey });
  };

  // Channel-aware progress timeline: delivery orders track through
  // "On the Way"/"Delivered"; pickup/dine-in orders end at "Picked Up".
  const timeline = timelineFor(order?.fulfillmentType);
  const currentStep = order ? timelineIndex(timeline, order.status) : -1;

  // Which payment banner to show — derived from the actual payment state, not
  // the order's fulfilment status. Returns null when no banner applies.
  const paymentBanner: "paid" | "cod" | "awaiting" | null = (() => {
    if (!order) return null;
    const paid = order.paymentStatus === "paid" || order.paymentStatus === "completed";
    // A changed order can owe a balance; the panel below asks for it.
    if (paid) return order.balanceDue ? null : "paid";
    const isCod = /cash|cod|on_delivery/i.test(order.paymentMethod ?? "");
    const cancelledOrFailed = ["cancelled", "failed"].includes(order.status);
    if (isCod) return cancelledOrFailed ? null : "cod";
    // Manual M-Pesa: already paid by the customer, being confirmed by the outlet (see the
    // status panel); it is not "awaiting payment".
    if (order.metadata?.payment_channel === "mpesa_manual") return null;
    // Prepaid method, not yet paid: awaiting payment (unless cancelled/failed, or the retry panel
    // already says so).
    if (cancelledOrFailed || order.paymentRetry) return null;
    return "awaiting";
  })();

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="size-7 animate-spin text-primary" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <p className="text-muted-foreground">Order not found or access denied.</p>
        <Button asChild variant="outline">
          <Link href={orgRoute(orgSlug, "/")}>Browse Menu</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto my-8 flex w-full max-w-2xl flex-col gap-6 px-4">
      {/* Payment banner — driven by the REAL payment state (paymentStatus + method),
          never by the order's fulfilment status. A pending payment must never show
          "Payment confirmed", regardless of whether the order is being prepared.
            • paid/completed            ⇒ green  "Payment confirmed"
            • COD / pay-on-delivery     ⇒ blue   "Cash on delivery" (until paid)
            • prepaid + pending/unpaid  ⇒ amber  "Awaiting payment" */}
      {paymentBanner === "paid" ? (
        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3">
          <CheckCircle2 className="size-5 shrink-0 text-green-600" />
          <div>
            <p className="text-sm font-semibold text-green-800">Payment confirmed!</p>
            <p className="text-xs text-green-700">
              {["completed", "delivered"].includes(order.status)
                ? "Thank you for your order."
                : "Your order has been received and is being processed."}
            </p>
          </div>
        </div>
      ) : paymentBanner === "cod" ? (
        <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
          <CreditCard className="size-5 shrink-0 text-blue-600" />
          <div>
            <p className="text-sm font-semibold text-blue-800">
              {isDeliveryFulfillment(order.fulfillmentType)
                ? "Pay on delivery"
                : "Pay at the counter"}
            </p>
            <p className="text-xs text-blue-700">
              {isDeliveryFulfillment(order.fulfillmentType)
                ? "Pay the rider in cash or M-Pesa when your order arrives."
                : "Pay in cash or M-Pesa when you collect your order."}
            </p>
          </div>
        </div>
      ) : paymentBanner === "awaiting" ? (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <Clock className="size-5 shrink-0 text-amber-600" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Awaiting payment</p>
            <p className="text-xs text-amber-700">
              Your order will be confirmed once payment is completed.
            </p>
          </div>
        </div>
      ) : null}

      <PaymentRetryPanel
        order={order}
        orgSlug={orgSlug}
        guest
        sessionId={sessionId || undefined}
        autoOpen={autoOpenPay}
        onPaid={refetchOrder}
      />

      {/* Pay Now — prepaid (Paystack / M-Pesa) orders that are still awaiting payment
          can be completed right here, no login required. */}
      {/* A pay-on-collection order may be paid early, but nothing is due yet: a quiet button. */}
      {isPayable && (
        <Button
          type="button"
          size="lg"
          variant={paymentBanner === "cod" ? "outline" : "default"}
          className="w-full gap-2"
          onClick={() => setPayOpen(true)}
        >
          <CreditCard className="size-5" />
          {paymentBanner === "cod" ? "Pay online now instead" : "Pay now"} ·{" "}
          {order.currency ?? "KES"} {order.grandTotal.toLocaleString()}
        </Button>
      )}

      {/* Header */}
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Order #{order.orderNumber}</h1>
          <p className="text-sm text-muted-foreground">
            Placed{" "}
            {formatDateTime(order.createdAt, {
              weekday: "short",
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
        <Badge variant={statusVariant(order.status)} className="w-fit text-sm">
          {order.status.replace(/_/g, " ")}
        </Badge>
      </header>

      <OrderStatusPanel order={order} />

      {/* Timeline */}
      {order.status !== "cancelled" && order.status !== "failed" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Order Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              {timeline.map((step, i) => {
                const StepIcon = step.icon;
                const reached = i <= currentStep;
                const isCurrent = i === currentStep;
                return (
                  <div key={step.label} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className="flex w-full items-center">
                      {i > 0 && (
                        <div
                          className={cn(
                            "h-0.5 flex-1",
                            reached ? "bg-brand-emphasis" : "bg-border",
                          )}
                        />
                      )}
                      <div
                        className={cn(
                          "flex size-8 items-center justify-center rounded-full transition-colors",
                          isCurrent
                            ? "bg-brand-emphasis text-brand-contrast ring-2 ring-brand-emphasis/30"
                            : reached
                              ? "bg-brand-emphasis text-brand-contrast"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        <StepIcon className="size-4" />
                      </div>
                      {i < timeline.length - 1 && (
                        <div
                          className={cn(
                            "h-0.5 flex-1",
                            i < currentStep ? "bg-brand-emphasis" : "bg-border",
                          )}
                        />
                      )}
                    </div>
                    <span
                      className={cn(
                        // Wrap (never clip) the step name: "Out for delivery" must stay readable on a phone.
                        "max-w-[64px] break-words text-center text-[10px] leading-tight sm:max-w-none sm:text-xs",
                        reached ? "font-medium text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Items */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Items</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(order.items ?? []).map((item, i) => (
            <div key={i} className="flex items-start justify-between gap-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="break-words font-medium text-foreground">{item.name}</p>
                <OrderLineDetails line={item} />
                <p className="text-xs text-muted-foreground">
                  {item.quantity} x KES {item.unitPrice.toLocaleString()}
                </p>
              </div>
              <p className="shrink-0 font-medium text-foreground">
                KES {item.totalPrice.toLocaleString()}
              </p>
            </div>
          ))}

          <div className="border-t border-border pt-3 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>KES {order.subtotal.toLocaleString()}</span>
            </div>
            {order.deliveryFee > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Delivery</span>
                <span>KES {order.deliveryFee.toLocaleString()}</span>
              </div>
            )}
            {order.discount > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Discount</span>
                <span>-KES {order.discount.toLocaleString()}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-border pt-2 font-semibold text-foreground">
              <span>Total</span>
              <span>
                {order.currency ?? "KES"} {order.grandTotal.toLocaleString()}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Delivery & Payment */}
      <div className="grid gap-4 sm:grid-cols-2">
        <OrderDestinationCard order={order} />
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="size-4 text-brand-emphasis" />
              Payment
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm capitalize text-muted-foreground">
              {order.paymentMethod?.replace(/_/g, " ") ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Status:{" "}
              <span className="capitalize">{order.paymentStatus?.replace(/_/g, " ") ?? "—"}</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Rating */}
      {["delivered", "completed"].includes(order.status) && (
        <RateOrderCard
          order={order}
          orgSlug={orgSlug}
          orderId={orderId}
          queryKey={["guest-order", orderId, sessionId]}
          autoOpen={autoOpenRating}
        />
      )}

      {/* The guest who placed it (same checkout session) may keep their details or add a password. */}
      {sessionId && order.metadata?.guest === true && authStatus !== "authenticated" && (
        <SaveDetailsCard
          orgSlug={orgSlug}
          details={guestDetailsFromOrder(order)}
          orderId={order.id}
          sessionId={sessionId}
        />
      )}

      {/* Actions */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button asChild variant="outline" className="min-h-11 w-full gap-2 sm:w-auto">
          <Link href={orgRoute(orgSlug, "/catalog")}>Continue Shopping</Link>
        </Button>
        {/* This page is the customer's tracker (status, rider and map update live). */}
        <CancelOrderControl orderId={order.id} status={order.status} guest sessionId={sessionId} />
      </div>

      {/* Treasury payment modal for paying a pending prepaid order from this page. */}
      <TreasuryPaymentModal
        open={payOpen}
        onOpenChange={(open) => {
          setPayOpen(open);
          // On close (success or cancel) refetch so the page reflects the new status.
          if (!open) refetchOrder();
        }}
        paymentIntentId={order.paymentIntentId ?? ""}
        initiateUrl={initiateUrl}
        tenantSlug={orgSlug}
        amount={order.grandTotal}
        currency={order.currency ?? "KES"}
        description={`Order ${order.orderNumber}`}
        referenceId={order.id}
        referenceType="order"
        onPaymentConfirmed={() => {
          setPayOpen(false);
          refetchOrder();
        }}
      />
    </div>
  );
}

export default function GuestOrderPage() {
  return (
    <SiteShell>
      <Suspense
        fallback={
          <div className="flex justify-center py-20">
            <Loader2 className="size-7 animate-spin text-primary" />
          </div>
        }
      >
        <GuestOrderContent />
      </Suspense>
    </SiteShell>
  );
}

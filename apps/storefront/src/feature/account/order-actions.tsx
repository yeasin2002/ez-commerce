"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { CommonInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  cancelOrder,
  type OrderDetails,
  type OrderSelfService,
  type ReturnReason,
} from "@/lib/data/orders";
import { convertToLocale } from "@/lib/util/money";
import {
  formatPersonalisation,
  getPersonalisation,
} from "@/lib/util/personalisation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { FormMessage } from "./form-message";
import { formatOrderDate, getReturnStatus, StatusBadge } from "./order-status";
import { ReturnForm } from "./return-form";

interface OrderActionsProps {
  order: OrderDetails;
  /** Null when it couldn't be loaded */
  selfService: OrderSelfService | null;
  reasons: ReturnReason[];
}

/** Cancelling, returning, and what became of it. */
export function OrderActions({
  order,
  selfService,
  reasons,
}: OrderActionsProps) {
  const [success, setSuccess] = useState<string | null>(null);

  return (
    <section
      aria-labelledby="order-actions-title"
      className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-6 space-y-4 text-xs text-ink/80 dark:text-canvas/80 font-sans leading-relaxed"
    >
      <h3
        id="order-actions-title"
        className="text-sm font-bold uppercase tracking-wider text-ink dark:text-canvas border-b border-hairline-soft/80 pb-3 font-sans"
      >
        Cancel or Return
      </h3>

      <FormMessage
        message={success ? { type: "success", text: success } : null}
      />

      {selfService ? (
        <>
          <Refund order={order} refund={selfService.refund} />
          <Returns order={order} returns={selfService.returns} />
          {order.status === "canceled" ? (
            <p>This order is cancelled.</p>
          ) : (
            <Choices
              order={order}
              selfService={selfService}
              reasons={reasons}
              onSuccess={setSuccess}
            />
          )}
        </>
      ) : (
        <p role="alert">
          We couldn&apos;t load what you can do with this order. Please reload
          the page.
        </p>
      )}
    </section>
  );
}

function Choices({
  order,
  selfService,
  reasons,
  onSuccess,
}: {
  order: OrderDetails;
  selfService: OrderSelfService;
  reasons: ReturnReason[];
  onSuccess: (message: string) => void;
}) {
  const { cancel_refusal, return_refusal, returnable_items } = selfService;
  const isDelivered = order.fulfillments?.some(
    ({ delivered_at, canceled_at }) => delivered_at && !canceled_at,
  );

  return (
    <>
      {!cancel_refusal && (
        <div className="space-y-3">
          <p>You can cancel this order until we pack it.</p>
          <CancelDialog order={order} onSuccess={onSuccess} />
        </div>
      )}
      {/* After delivery, returning is what matters */}
      {cancel_refusal && !isDelivered && <p>{cancel_refusal}</p>}

      {return_refusal ? (
        <p>{return_refusal}</p>
      ) : (
        <ReturnDialog
          order={order}
          returnableItems={returnable_items}
          reasons={reasons}
          onSuccess={onSuccess}
        />
      )}
    </>
  );
}

function Refund({
  order,
  refund: { refunded, due },
}: {
  order: OrderDetails;
  refund: OrderSelfService["refund"];
}) {
  const format = (amount: number) =>
    convertToLocale({ amount, currency_code: order.currency_code });

  return (
    <>
      {refunded > 0 && (
        <p>We refunded {format(refunded)} to your original payment method.</p>
      )}
      {due > 0 && (
        <p className="font-semibold text-sale">
          Your payment of {format(due)} hasn&apos;t been refunded yet, because
          the refund couldn&apos;t be made automatically. Please contact us with
          your order number.
        </p>
      )}
    </>
  );
}

function Returns({
  order,
  returns,
}: {
  order: OrderDetails;
  returns: OrderSelfService["returns"];
}) {
  if (!returns.length) return null;

  const names = new Map(
    (order.items ?? []).map((item) => {
      const printed = getPersonalisation(item);
      return [
        item.id,
        [
          item.product_title ?? item.title,
          item.variant_title,
          printed && formatPersonalisation(printed),
        ]
          .filter(Boolean)
          .join(", "),
      ];
    }),
  );

  return (
    <ul aria-label="Your returns" className="space-y-3">
      {returns.map((orderReturn) => (
        <li
          key={orderReturn.id}
          className="border border-hairline-soft rounded-lg p-4 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge {...getReturnStatus(orderReturn)} />
            {orderReturn.requested_at && (
              <span className="text-mute">
                {formatOrderDate(orderReturn.requested_at)}
              </span>
            )}
          </div>
          <ul>
            {orderReturn.items.map(({ id, item_id, quantity, reason }) => (
              <li key={id} className="wrap-break-word">
                {quantity} × {names.get(item_id)}
                {reason && ` (${reason.label})`}
              </li>
            ))}
          </ul>
          {orderReturn.status === "requested" && (
            <p className="text-mute">
              Please wait for our reply before you send anything back.
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function CancelDialog({
  order,
  onSuccess,
}: {
  order: OrderDetails;
  onSuccess: (message: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { reason: "" } });

  const confirm = handleSubmit(async ({ reason }) => {
    const message = await cancelOrder(
      order.id,
      reason.trim() || undefined,
    ).catch(() => "We couldn't reach the store. Please try again.");
    setError(message);
    if (!message) {
      setIsOpen(false);
      onSuccess("Your order has been cancelled.");
    }
  });

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (isSubmitting) return;
        setError(null);
        setIsOpen(open);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          className="rounded-full h-10 px-5 text-xs font-semibold"
        >
          Cancel order
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel order #{order.display_id}?</AlertDialogTitle>
          <AlertDialogDescription>
            This can&apos;t be undone.
            {order.payment_status === "captured" &&
              " We will ask the payment provider to refund your payment."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <CommonInput
          label="Reason (optional)"
          id="cancel-reason"
          textarea
          className="min-h-24"
          disabled={isSubmitting}
          error={errors.reason}
          {...register("reason", {
            maxLength: { value: 500, message: "Use at most 500 characters" },
          })}
        />
        <FormMessage message={error ? { type: "error", text: error } : null} />
        <AlertDialogFooter>
          <AlertDialogCancel
            disabled={isSubmitting}
            className="rounded-full h-10"
          >
            Keep order
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isSubmitting}
            onClick={(event) => {
              // Keep the dialog open until the backend has answered
              event.preventDefault();
              confirm();
            }}
            className="rounded-full h-10"
          >
            {isSubmitting ? "Cancelling..." : "Yes, cancel order"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ReturnDialog({
  order,
  returnableItems,
  reasons,
  onSuccess,
}: {
  order: OrderDetails;
  returnableItems: OrderSelfService["returnable_items"];
  reasons: ReturnReason[];
  onSuccess: (message: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          className="rounded-full h-10 px-5 text-xs font-semibold"
        >
          Return items
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Return items</AlertDialogTitle>
          <AlertDialogDescription>
            Items must be unused. We will check your request and reply before
            you send anything back.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ReturnForm
          order={order}
          returnableItems={returnableItems}
          reasons={reasons}
          onSaved={() => {
            setIsOpen(false);
            onSuccess("We received your return request.");
          }}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

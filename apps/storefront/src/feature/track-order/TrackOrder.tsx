"use client";

import { CommonInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/feature/account/form-message";
import {
  DeliveryMethod,
  OrderItems,
  OrderSummary,
} from "@/feature/account/order-sections";
import {
  formatOrderDate,
  getOrderStatus,
  StatusBadge,
} from "@/feature/account/order-status";
import { OrderTimeline } from "@/feature/account/order-timeline";
import { zodResolver } from "@hookform/resolvers/zod";
import { lookupOrder, type PublicOrder } from "@lib/data/orders";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";

const lookupSchema = z.object({
  order_number: z
    .string()
    .trim()
    .regex(/^#?\d{1,9}$/, "Enter your order number, for example 1024"),
  contact: z
    .string()
    .trim()
    .min(6, "Enter the email address or phone number you ordered with")
    .max(254, "Enter the email address or phone number you ordered with"),
});

type LookupFormData = z.infer<typeof lookupSchema>;

export function TrackOrder() {
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LookupFormData>({
    resolver: zodResolver(lookupSchema),
    defaultValues: { order_number: "", contact: "" },
  });

  const onSubmit = async (data: LookupFormData) => {
    setError(null);
    try {
      const result = await lookupOrder(data);
      setOrder(result.order);
      setError(result.error);
    } catch {
      setError("We couldn't reach the store. Please try again.");
    }
  };

  if (order) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2
                // The form is gone, so move keyboard and screen reader users here
                ref={(heading) => heading?.focus()}
                tabIndex={-1}
                className="text-3xl uppercase tracking-wider outline-none"
              >
                Order #{order.display_id}
              </h2>
              <StatusBadge {...getOrderStatus(order)} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Placed on {formatOrderDate(order.created_at, true)}
            </p>
          </div>
          <Button
            variant="outline"
            className="rounded-full h-10 px-5 text-xs font-semibold"
            onClick={() => {
              reset();
              setOrder(null);
            }}
          >
            Track another order
          </Button>
        </div>
        <OrderTimeline order={order} />
        <DeliveryMethod order={order} />
        <OrderItems order={order} />
        <OrderSummary order={order} />
      </div>
    );
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="max-w-md space-y-5"
    >
      <CommonInput
        label="Order number"
        placeholder="e.g. 1024"
        error={errors.order_number}
        {...register("order_number")}
      />
      <CommonInput
        label="Email address or phone number"
        placeholder="The one you ordered with"
        error={errors.contact}
        {...register("contact")}
      />
      <FormMessage message={error ? { type: "error", text: error } : null} />
      <Button
        type="submit"
        disabled={isSubmitting}
        className="rounded-full h-11 px-7 text-xs font-semibold uppercase tracking-wider"
      >
        {isSubmitting ? "Searching..." : "Track order"}
      </Button>
    </form>
  );
}

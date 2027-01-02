"use client";

import { PersonalisationLine } from "@/components/shared/personalisation-line";
import { CommonInput } from "@/components/shared";
import {
  AlertDialogCancel,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  requestReturn,
  type OrderDetails,
  type OrderSelfService,
  type ReturnReason,
} from "@/lib/data/orders";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, type FieldError } from "react-hook-form";
import * as z from "zod";
import { FormMessage } from "./form-message";

const getSchema = (needsReason: boolean) =>
  z.object({
    // Selects have text values
    quantities: z
      .record(z.string(), z.string())
      .refine(
        (quantities) => Object.values(quantities).some((q) => Number(q) > 0),
        "Choose at least one item to return",
      ),
    reasonId: z.string().min(needsReason ? 1 : 0, "Please choose a reason"),
    note: z.string().trim().max(500, "Use at most 500 characters"),
  });

type ReturnFormData = z.infer<ReturnType<typeof getSchema>>;

interface ReturnFormProps {
  order: OrderDetails;
  returnableItems: OrderSelfService["returnable_items"];
  reasons: ReturnReason[];
  onSaved: () => void;
}

export function ReturnForm({
  order,
  returnableItems,
  reasons,
  onSaved,
}: ReturnFormProps) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ReturnFormData>({
    resolver: zodResolver(getSchema(reasons.length > 0)),
    defaultValues: {
      quantities: Object.fromEntries(
        returnableItems.map(({ id }) => [id, "0"]),
      ),
      reasonId: "",
      note: "",
    },
  });
  const quantityError = errors.quantities as FieldError | undefined;

  const onSubmit = async ({ quantities, reasonId, note }: ReturnFormData) => {
    const message = await requestReturn(order.id, {
      items: Object.entries(quantities)
        .map(([id, quantity]) => ({ id, quantity: Number(quantity) }))
        .filter(({ quantity }) => quantity > 0),
      reason_id: reasonId || undefined,
      note: note || undefined,
    }).catch(() => "We couldn't reach the store. Please try again.");
    setError(message);
    if (!message) onSaved();
  };

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="min-w-0 space-y-5 font-sans"
    >
      <fieldset
        aria-describedby={quantityError ? "quantities-error" : undefined}
        className="min-w-0 space-y-3"
      >
        <legend className="mb-2 text-[11px] font-bold uppercase tracking-wider text-mute">
          How many do you want to return?
        </legend>
        {returnableItems.map(({ id, quantity }) => {
          const item = order.items?.find((orderItem) => orderItem.id === id);
          return (
            <div key={id} className="flex items-center justify-between gap-3">
              <label htmlFor={`return-${id}`} className="min-w-0 text-xs">
                <span className="block font-bold wrap-break-word">
                  {item?.product_title ?? item?.title}
                </span>
                <span className="text-muted-foreground">
                  {item?.variant_title}
                </span>
                {item && (
                  <PersonalisationLine
                    item={item}
                    currencyCode={order.currency_code}
                  />
                )}
              </label>
              <NativeSelect
                id={`return-${id}`}
                className="shrink-0"
                {...register(`quantities.${id}`)}
              >
                {Array.from({ length: quantity + 1 }, (_, count) => (
                  <NativeSelectOption key={count} value={count}>
                    {count}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          );
        })}
        {quantityError && (
          <p
            id="quantities-error"
            role="alert"
            className="text-xs font-semibold text-sale"
          >
            {quantityError.message}
          </p>
        )}
      </fieldset>

      {reasons.length > 0 && (
        <div className="space-y-1.5">
          <label
            htmlFor="return-reason"
            className="text-[11px] font-bold uppercase tracking-wider text-mute"
          >
            Reason
          </label>
          <NativeSelect
            id="return-reason"
            className="w-full"
            aria-invalid={!!errors.reasonId}
            aria-describedby={errors.reasonId ? "reason-error" : undefined}
            {...register("reasonId")}
          >
            <NativeSelectOption value="">Choose a reason</NativeSelectOption>
            {reasons.map(({ id, label }) => (
              <NativeSelectOption key={id} value={id}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {errors.reasonId && (
            <p
              id="reason-error"
              role="alert"
              className="text-xs font-semibold text-sale"
            >
              {errors.reasonId.message}
            </p>
          )}
        </div>
      )}

      <CommonInput
        label="Swap or refund, and anything else (optional)"
        id="return-note"
        textarea
        className="min-h-24"
        error={errors.note}
        {...register("note")}
      />

      <FormMessage message={error ? { type: "error", text: error } : null} />

      <AlertDialogFooter>
        <AlertDialogCancel
          disabled={isSubmitting}
          className="rounded-full h-10"
        >
          Close
        </AlertDialogCancel>
        <Button
          type="submit"
          disabled={isSubmitting}
          className="rounded-full h-10"
        >
          {isSubmitting ? "Sending..." : "Request return"}
        </Button>
      </AlertDialogFooter>
    </form>
  );
}

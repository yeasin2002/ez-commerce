"use client";

import { CommonInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { zodResolver } from "@hookform/resolvers/zod";
import { sdk } from "@lib/config";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";

const notifySchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  website: z.string(),
});

type NotifyFormData = z.infer<typeof notifySchema>;

/** Asks for one email when a sold-out option is back. Shows nothing when the store can't send emails. */
export function NotifyMe({ variantId }: { variantId: string }) {
  const { countryCode } = useParams<{ countryCode: string }>();
  const [savedVariantId, setSavedVariantId] = useState<string | null>(null);

  const { data: emailStatus } = useQuery({
    queryKey: ["email-status"],
    queryFn: () =>
      sdk.client.fetch<{ enabled: boolean }>("/store/email-status"),
    staleTime: Infinity,
  });

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<NotifyFormData>({
    resolver: zodResolver(notifySchema),
    defaultValues: { email: "", website: "" },
  });

  const onSubmit = async (values: NotifyFormData) => {
    try {
      await sdk.client.fetch("/store/stock-alerts", {
        method: "POST",
        body: {
          ...values,
          variant_id: variantId,
          country_code: countryCode.toLowerCase(),
        },
      });
      setSavedVariantId(variantId);
    } catch (error) {
      const { status } = error as { status?: number };
      setError("root", {
        message:
          status === 429
            ? "You have asked several times already. Please try again in 15 minutes."
            : status === 400
              ? "This option may be in stock again. Please reload the page."
              : "We couldn't save your request. Please try again.",
      });
    }
  };

  if (!emailStatus?.enabled) return null;

  if (savedVariantId === variantId) {
    return (
      <p role="status" className="text-sm text-success">
        Done. We will send you one email when this option is back in stock.
      </p>
    );
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-3 rounded-2xl border border-hairline-soft p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <CommonInput
          label="Email me when it's back"
          type="email"
          placeholder="you@example.com"
          error={errors.email}
          {...register("email")}
          id="notify-me-email"
        />
        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-11 rounded-full px-6 text-xs sm:mt-6"
        >
          {isSubmitting ? "Saving..." : "Notify me"}
        </Button>
      </div>

      {/* Hidden from people and screen readers. A request with this field filled in is ignored. */}
      <div aria-hidden className="absolute -left-[9999px]">
        <label htmlFor="notify-me-website">Leave this field empty</label>
        <input
          id="notify-me-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          {...register("website")}
        />
      </div>

      {errors.root && (
        <p role="alert" className="text-sm text-sale">
          {errors.root.message}
        </p>
      )}
      <p className="text-xs text-mute">
        You get one email, and we don&apos;t use your address for anything else.
      </p>
    </form>
  );
}

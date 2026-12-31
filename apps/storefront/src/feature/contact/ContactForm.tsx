"use client";

import { CommonInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { zodResolver } from "@hookform/resolvers/zod";
import { sdk } from "@lib/config";
import { AlertCircle, Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";

const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters long")
    .max(100, "Name must be at most 100 characters long"),
  email: z.string().trim().email("Please enter a valid email address"),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters long")
    .max(5000, "Message must be at most 5000 characters long"),
  agreeToPolicy: z.literal(true, {
    message: "You must agree to the Privacy Policy",
  }),
  website: z.string(),
});

type ContactFormData = z.infer<typeof contactSchema>;

export function ContactForm({
  countryCode,
  supportEmail,
}: {
  countryCode: string;
  supportEmail: string;
}) {
  const [isSubmitted, setIsSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    setError,
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", message: "", website: "" },
  });

  const onSubmit = async ({
    name,
    email,
    message,
    website,
  }: ContactFormData) => {
    try {
      await sdk.client.fetch("/store/contact", {
        method: "POST",
        body: { name, email, message, website },
      });
      setIsSubmitted(true);
      reset();
    } catch (error) {
      const isLimited = (error as { status?: number }).status === 429;
      setError("root", {
        message: isLimited
          ? "You have sent several messages already. Please try again in 15 minutes."
          : "Your message could not be sent. Please try again.",
      });
    }
  };

  return isSubmitted ? (
    // Success Screen
    <div role="status" className="py-12 text-center space-y-4 max-w-md mx-auto">
      <div className="h-16 w-16 bg-sale/10 text-sale rounded-full flex items-center justify-center mx-auto mb-6">
        <Check className="h-8 w-8" />
      </div>
      <h2 className="font-display text-3xl uppercase">Message sent</h2>
      <p className="text-xs text-mute leading-relaxed">
        Thank you for writing to us. We will answer by email.
      </p>
      <Button
        variant="outline"
        onClick={() => setIsSubmitted(false)}
        className="mt-6 h-10 rounded-full px-6 text-xs tracking-wider"
      >
        Send Another Message
      </Button>
    </div>
  ) : (
    // Form Screen
    <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div>
        <h2 className="font-display text-2xl uppercase tracking-wide">
          Contact Us
        </h2>
        <p className="mt-2 text-xs text-mute leading-relaxed">
          Please submit all general enquiries in the contact form below and we
          look forward to hearing from you soon.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Name field */}
        <CommonInput
          label="Your Name"
          placeholder="e.g. John Doe"
          error={errors.name}
          {...register("name")}
        />

        {/* Email field */}
        <CommonInput
          label="Your Email"
          placeholder="e.g. john@example.com"
          type="email"
          error={errors.email}
          {...register("email")}
        />
      </div>

      {/* Message field */}
      <CommonInput
        label="Your Message"
        placeholder="Enter please your message"
        textarea
        error={errors.message}
        {...register("message")}
      />

      {/* Privacy Policy Checkbox */}
      <div className="space-y-2">
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            {...register("agreeToPolicy")}
            className="mt-1 shrink-0 rounded border-hairline dark:border-border accent-ink dark:accent-foreground h-3.5 w-3.5 focus:ring-0 focus:ring-offset-0 focus:outline-none"
          />
          <span className="text-xs text-charcoal dark:text-stone leading-snug">
            I agree to the{" "}
            <Link
              href={`/${countryCode}/privacy-policy`}
              target="_blank"
              className="underline hover:text-ink dark:hover:text-foreground transition-colors"
            >
              Privacy Policy
            </Link>{" "}
            of the website.
          </span>
        </label>
        {errors.agreeToPolicy && (
          <span className="text-[10px] font-semibold text-sale flex items-center gap-1">
            <AlertCircle className="h-3 w-3 shrink-0" />
            {errors.agreeToPolicy.message}
          </span>
        )}
      </div>

      {/* Hidden from people and screen readers. A message with this field filled in is ignored. */}
      <div aria-hidden className="absolute -left-[9999px]">
        <label htmlFor="website">Leave this field empty</label>
        <input
          id="website"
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
          {errors.root.message} You can also write to {supportEmail}.
        </p>
      )}

      {/* Submit button */}
      <div className="pt-2">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-11 rounded-full px-8 text-xs uppercase tracking-wider"
        >
          {isSubmitting ? "Sending..." : "Send"}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { CommonInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateCustomer } from "@/lib/data/customer";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { FormMessage, type FormMessageValue } from "./form-message";
import { splitFullName } from "./full-name";

const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .min(3, "Full name must be at least 3 characters"),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required")
    .regex(/^\+?[0-9\s-]{8,20}$/, "Please enter a valid phone number"),
});

type ProfileFormData = z.infer<typeof profileSchema>;

interface ProfileFormProps extends ProfileFormData {
  email: string;
}

export function ProfileForm({ fullName, phone, email }: ProfileFormProps) {
  const [message, setMessage] = useState<FormMessageValue>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName, phone },
  });

  const onSubmit = async (data: ProfileFormData) => {
    setMessage(null);
    try {
      const result = await updateCustomer({
        ...splitFullName(data.fullName),
        phone: data.phone,
      });
      setMessage(
        result.success
          ? { type: "success", text: "Your profile has been saved." }
          : { type: "error", text: result.error! },
      );
    } catch {
      setMessage({
        type: "error",
        text: "We couldn't reach the store. Please try again.",
      });
    }
  };

  return (
    <form
      method="post"
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="max-w-2xl space-y-5"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <CommonInput
          label="Full Name"
          placeholder="Enter your name"
          error={errors.fullName}
          {...register("fullName")}
        />
        <CommonInput
          label="Phone Number"
          type="tel"
          placeholder="Enter phone number"
          error={errors.phone}
          {...register("phone")}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="text-[11px] font-bold uppercase tracking-wider text-mute"
          >
            Email Address
          </label>
          <Input
            id="email"
            type="email"
            value={email}
            readOnly
            className="w-full h-11 rounded-full border px-5 py-3 text-xs border-hairline-soft bg-cloud/50 text-mute cursor-not-allowed"
          />
          <p className="text-[10px] text-mute font-sans">
            Your email address can&apos;t be changed.
          </p>
        </div>
      </div>

      <FormMessage message={message} />

      <div className="pt-4 border-t border-hairline-soft/80 flex justify-start">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="rounded-full bg-ink hover:bg-charcoal text-canvas px-7 py-3 text-xs font-semibold uppercase tracking-wider border-none h-11 cursor-pointer font-sans"
        >
          {isSubmitting ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}

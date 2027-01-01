"use client";

import { CommonInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { changePassword } from "@/lib/data/customer";
import { zodResolver } from "@hookform/resolvers/zod";
import { IconLock } from "@tabler/icons-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { FormMessage, type FormMessageValue } from "./form-message";

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(1, "New password is required")
      .min(8, "New password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type PasswordFormData = z.infer<typeof passwordSchema>;

export function PasswordForm() {
  const [message, setMessage] = useState<FormMessageValue>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (data: PasswordFormData) => {
    setMessage(null);
    try {
      const result = await changePassword(
        data.currentPassword,
        data.newPassword,
      );
      if (result.success) {
        reset();
        setMessage({
          type: "success",
          text: "Your password has been changed.",
        });
      } else {
        setMessage({ type: "error", text: result.error! });
      }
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
      className="max-w-xl space-y-5"
    >
      <h3 className="text-sm font-bold uppercase tracking-wider text-ink dark:text-canvas border-b border-hairline-soft/80 pb-3 mb-4 font-sans flex items-center gap-2">
        <IconLock size={16} />
        <span>Change Password</span>
      </h3>

      <CommonInput
        label="Current Password"
        type="password"
        placeholder="Enter current password"
        error={errors.currentPassword}
        {...register("currentPassword")}
      />

      <CommonInput
        label="New Password"
        type="password"
        placeholder="Enter new password"
        error={errors.newPassword}
        {...register("newPassword")}
      />

      <CommonInput
        label="Confirm New Password"
        type="password"
        placeholder="Re-enter new password"
        error={errors.confirmPassword}
        {...register("confirmPassword")}
      />

      <FormMessage message={message} />

      <div className="pt-2">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="rounded-full bg-ink hover:bg-charcoal text-canvas px-6 py-2.5 text-xs font-semibold uppercase tracking-wider border-none h-11 cursor-pointer font-sans"
        >
          {isSubmitting ? "Updating..." : "Update Password"}
        </Button>
      </div>
    </form>
  );
}

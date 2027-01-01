"use client";

import { AuthInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { SocialLogin } from "@/feature/auth/social-auth";
import { login } from "@/lib/data/customer";
import { WISHLIST_QUERY_KEY } from "@/lib/hooks/use-wishlist";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle, Lock, Mail, SendHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";

// Form Validation Schema using Zod
const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters long"),
});

type LoginFormData = z.infer<typeof loginSchema>;

interface LoginFormProps {
  countryCode: string;
  destination: string;
}

export default function LoginForm({
  countryCode,
  destination,
}: LoginFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    setApiError(null);
    const formData = new FormData();
    formData.append("email", data.email);
    formData.append("password", data.password);

    try {
      const res = await login(null, formData);
      if (res && res.state === "error") {
        setApiError(res.error || "Invalid email or password");
      } else if (res && res.state === "verification_required") {
        setApiError(
          "Email verification is required. Redirecting to verification...",
        );
        setTimeout(() => {
          router.push(
            `/${countryCode}/verify-email?email=${encodeURIComponent(data.email)}`,
          );
        }, 1500);
      } else {
        queryClient.removeQueries({ queryKey: WISHLIST_QUERY_KEY });
        setIsSubmitted(true);
        reset();
        router.push(destination);
      }
    } catch (e) {
      setApiError(
        e instanceof Error ? e.message : "An unexpected error occurred",
      );
    }
  };

  if (isSubmitted) {
    return (
      <div className="py-16 text-center space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="h-14 w-14 bg-[#6a35f2]/10 dark:bg-[#6a35f2]/20 text-[#6a35f2] rounded-full flex items-center justify-center mx-auto mb-4 border border-[#6a35f2]/20 dark:border-[#6a35f2]/40 shadow-inner">
          <CheckCircle className="h-7 w-7" />
        </div>
        <h2 className="font-display text-3xl uppercase tracking-tight text-foreground">
          Success!
        </h2>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Welcome back! You have logged in successfully.
          <br />
          Redirecting...
        </p>
      </div>
    );
  }

  return (
    <div>
      <form
        method="post"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-5"
      >
        {/* Header Title */}
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Welcome back
          </h1>
          <p className="text-[11px] text-muted-foreground">
            Enter your credentials to access your account.
          </p>
        </div>

        {/* Input Fields */}
        <div className="space-y-3.5 pt-2">
          {/* Email field */}
          <AuthInput
            type="email"
            placeholder="Email address"
            icon={<Mail className="h-3.5 w-3.5" />}
            error={errors.email}
            disabled={isSubmitting}
            {...register("email")}
          />

          {/* Password field */}
          <AuthInput
            type="password"
            placeholder="Password"
            icon={<Lock className="h-3.5 w-3.5" />}
            error={errors.password}
            disabled={isSubmitting}
            {...register("password")}
          />

          {/* Forgot Password Link */}
          <div className="flex justify-end mt-0.5">
            <Link
              href={`/${countryCode}/forgot-password`}
              className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
            >
              Forgot Password?
            </Link>
          </div>
        </div>

        {apiError && (
          <div className="text-[11px] text-red-500 bg-red-500/10 border border-red-500/20 px-4 py-2.5 rounded-full text-center font-medium animate-in fade-in duration-300">
            {apiError}
          </div>
        )}

        {/* Submit Button */}
        <div className="pt-1">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-10 rounded-full bg-[#6a35f2] hover:bg-[#5829d6] text-white font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer text-xs uppercase tracking-wider focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-[#6a35f2] border-none shadow-md shadow-purple-900/10"
          >
            {isSubmitting ? (
              "Logging In..."
            ) : (
              <>
                Log In
                <SendHorizontal className="h-3 w-3 fill-white text-white" />
              </>
            )}
          </Button>
        </div>

        {/* Sign Up Link */}
        <p className="text-xs text-muted-foreground text-center mt-4">
          Don&apos;t have an account?{" "}
          <Link
            href={`/${countryCode}/register`}
            className="text-foreground font-semibold underline hover:no-underline transition-all"
          >
            Sign Up
          </Link>
        </p>
      </form>

      <SocialLogin
        countryCode={countryCode}
        toCheckout={destination.endsWith("/checkout")}
      />
    </div>
  );
}

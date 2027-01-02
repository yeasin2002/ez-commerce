"use client";

import { AuthInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { SocialLogin } from "@/feature/auth/social-auth";
import { InviteNote } from "@/feature/rewards/invite-note";
import { signup } from "@/lib/data/customer";
import { WISHLIST_QUERY_KEY } from "@/lib/hooks/use-wishlist";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle,
  Lock,
  Mail,
  Phone,
  SendHorizontal,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { useForm } from "react-hook-form";
import { newPasswordSchema } from "@lib/util/password";
import * as z from "zod";

// Form Validation Schema using Zod
const registerSchema = z.object({
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
  phone: z.string().min(1, "Phone number is required"),
  password: newPasswordSchema,
});

type RegisterFormData = z.infer<typeof registerSchema>;

interface PageProps {
  params: Promise<{
    countryCode: string;
  }>;
  searchParams: Promise<{ ref?: string | string[] }>;
}

export default function RegisterPage({ params, searchParams }: PageProps) {
  const { countryCode } = use(params);
  const { ref: inviteCode } = use(searchParams);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isVerificationRequired, setIsVerificationRequired] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
      password: "",
    },
  });

  const onSubmit = async (data: RegisterFormData) => {
    setApiError(null);
    const formData = new FormData();
    formData.append("first_name", data.first_name);
    formData.append("last_name", data.last_name);
    formData.append("email", data.email);
    formData.append("phone", data.phone);
    formData.append("password", data.password);

    try {
      const res = await signup(null, formData);
      if (res && res.state === "error") {
        setApiError(res.error || "An error occurred during registration");
      } else if (res && res.state === "verification_required") {
        setIsVerificationRequired(true);
        setIsSubmitted(true);
        reset();
        setTimeout(() => {
          router.push(
            `/${countryCode}/verify-email?email=${encodeURIComponent(data.email)}`,
          );
        }, 2000);
      } else {
        queryClient.removeQueries({ queryKey: WISHLIST_QUERY_KEY });
        setIsSubmitted(true);
        reset();
        router.push(`/${countryCode}/account`);
      }
    } catch (e) {
      setApiError(
        e instanceof Error ? e.message : "An unexpected error occurred",
      );
    }
  };

  if (isSubmitted) {
    return (
      <div className="py-16 text-center space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 font-sans">
        <div className="h-14 w-14 bg-[#6a35f2]/10 dark:bg-[#6a35f2]/20 text-[#6a35f2] rounded-full flex items-center justify-center mx-auto mb-4 border border-[#6a35f2]/20 dark:border-[#6a35f2]/40 shadow-inner">
          <CheckCircle className="h-7 w-7" />
        </div>
        <h2 className="font-display text-3xl uppercase tracking-tight text-foreground">
          {isVerificationRequired ? "Verify Account" : "Success!"}
        </h2>
        {isVerificationRequired ? (
          <p className="text-xs text-muted-foreground leading-relaxed">
            Your account was registered. A verification code has been generated.
            <br />
            Redirecting to verification page...
          </p>
        ) : (
          <p className="text-xs text-muted-foreground leading-relaxed">
            Your account has been created successfully.
            <br />
            Redirecting to account dashboard...
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      <form
        method="post"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-5 font-sans"
      >
        {/* Header Title */}
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Create account
          </h1>
          <p className="text-[11px] text-muted-foreground">
            Join us to manage orders, wishlist, and track shipments.
          </p>
        </div>

        <InviteNote code={inviteCode} />

        {/* Input Fields */}
        <div className="space-y-3.5 pt-2">
          {/* Name Fields (Side-by-side) */}
          <div className="grid grid-cols-2 gap-3">
            {/* First Name */}
            <AuthInput
              type="text"
              placeholder="First name"
              icon={<User className="h-3.5 w-3.5" />}
              error={errors.first_name}
              disabled={isSubmitting}
              {...register("first_name")}
            />
            {/* Last Name */}
            <AuthInput
              type="text"
              placeholder="Last name"
              icon={<User className="h-3.5 w-3.5" />}
              error={errors.last_name}
              disabled={isSubmitting}
              {...register("last_name")}
            />
          </div>

          {/* Email field */}
          <AuthInput
            type="email"
            placeholder="Email address"
            icon={<Mail className="h-3.5 w-3.5" />}
            error={errors.email}
            disabled={isSubmitting}
            {...register("email")}
          />

          {/* Phone field */}
          <AuthInput
            type="tel"
            placeholder="Phone number"
            icon={<Phone className="h-3.5 w-3.5" />}
            error={errors.phone}
            disabled={isSubmitting}
            {...register("phone")}
          />

          {/* Password field */}
          <AuthInput
            type="password"
            placeholder="Password (min 8 characters)"
            icon={<Lock className="h-3.5 w-3.5" />}
            error={errors.password}
            disabled={isSubmitting}
            {...register("password")}
          />
        </div>

        {apiError && (
          <div className="text-[11px] text-red-500 bg-red-500/10 border border-red-500/20 px-4 py-2.5 rounded-full text-center font-medium animate-in fade-in duration-300 font-sans">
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
              "Creating Account..."
            ) : (
              <>
                Register
                <SendHorizontal className="h-3 w-3 fill-white text-white" />
              </>
            )}
          </Button>
        </div>

        <p className="text-[11px] text-muted-foreground text-center">
          By creating an account, you agree to our{" "}
          <Link
            href={`/${countryCode}/terms-and-conditions`}
            target="_blank"
            className="text-foreground underline hover:no-underline transition-all"
          >
            Terms and Conditions
          </Link>{" "}
          and{" "}
          <Link
            href={`/${countryCode}/privacy-policy`}
            target="_blank"
            className="text-foreground underline hover:no-underline transition-all"
          >
            Privacy Policy
          </Link>
          .
        </p>

        {/* Sign In Link */}
        <p className="text-xs text-muted-foreground text-center mt-4">
          Already have an account?{" "}
          <Link
            href={`/${countryCode}/login`}
            className="text-foreground font-semibold underline hover:no-underline transition-all"
          >
            Sign In
          </Link>
        </p>
      </form>

      <SocialLogin countryCode={countryCode} />
    </div>
  );
}

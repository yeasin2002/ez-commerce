import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verify Your Email",
  description:
    "Enter your verification code to finish creating your account.",
};

export default function VerifyEmailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

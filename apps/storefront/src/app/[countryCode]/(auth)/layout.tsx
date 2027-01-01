import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import React from "react";

export const metadata: Metadata = {
  robots: { index: false },
};

interface AuthLayoutProps {
  children: React.ReactNode;
  params: Promise<{ countryCode: string }>;
}

export default async function AuthLayout({
  children,
  params,
}: AuthLayoutProps) {
  const { countryCode } = await params;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row font-sans transition-colors duration-200">
      {/* Left Column: Centered Form Container */}
      <div className="relative w-full md:w-1/2 min-h-screen md:min-h-0 flex flex-col justify-center items-center px-6 py-12 sm:px-12 lg:px-20 pt-safe pb-safe">
        <div className="absolute top-0 right-0 pt-safe">
          <Button
            asChild
            variant="outline"
            className="m-4 size-10 rounded-full p-0"
          >
            <Link
              href={`/${countryCode}`}
              aria-label="Back to the home page"
              title="Back to the home page"
            >
              <ArrowLeft />
            </Link>
          </Button>
        </div>
        <div className="w-full max-w-[320px] space-y-6">{children}</div>
      </div>

      {/* Right Column: Illustration Section */}
      <div className="hidden md:flex md:w-1/2 p-6 bg-background">
        <div className="relative w-full rounded-[2.5rem] overflow-hidden border border-border">
          <Image
            src="/login-illustration.png"
            alt="Welcome Illustration"
            fill
            className="object-cover pointer-events-none"
            priority
          />
        </div>
      </div>
    </div>
  );
}

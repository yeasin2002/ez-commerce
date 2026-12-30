import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import React from "react";
import { stepButtonClass } from "./StepCard";

interface CheckoutMessageProps {
  title: string;
  text: string;
  countryCode: string;
  children?: React.ReactNode;
}

export function CheckoutMessage({
  title,
  text,
  countryCode,
  children,
}: CheckoutMessageProps) {
  return (
    <div className="container-page py-16">
      <div className="max-w-md mx-auto bg-canvas border border-hairline-soft rounded-xl p-8 text-center space-y-5">
        <ShoppingBag className="h-6 w-6 mx-auto text-mute" />
        <h1 className="text-2xl font-display font-normal uppercase tracking-wider text-ink">
          {title}
        </h1>
        <p className="text-xs text-mute font-sans leading-relaxed">{text}</p>
        {children}
        <Link
          href={`/${countryCode}/shop`}
          className={`${stepButtonClass} inline-flex items-center`}
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}

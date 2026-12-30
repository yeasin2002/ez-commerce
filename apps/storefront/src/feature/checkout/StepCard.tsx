import { Check, ChevronDown, ChevronUp } from "lucide-react";
import React from "react";

interface StepCardProps {
  step: number;
  title: string;
  isActive: boolean;
  isComplete: boolean;
  isLocked: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

export function StepCard({
  step,
  title,
  isActive,
  isComplete,
  isLocked,
  onToggle,
  children,
}: StepCardProps) {
  return (
    <section className="bg-canvas border border-hairline-soft rounded-xl overflow-hidden transition-all duration-300">
      <button
        type="button"
        onClick={onToggle}
        disabled={isLocked}
        aria-expanded={isActive}
        className="w-full p-5 flex items-center justify-between cursor-pointer select-none bg-canvas hover:bg-cloud/5 transition-colors disabled:cursor-not-allowed"
      >
        <span className="flex items-center gap-3">
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold font-sans transition-colors ${
              isActive
                ? "bg-ink text-canvas"
                : isComplete
                  ? "bg-[#0f766e] text-canvas"
                  : "bg-ink/10 text-ink/60 dark:bg-ink/20 dark:text-ink/80"
            }`}
          >
            {isComplete && !isActive ? (
              <Check className="h-4 w-4 stroke-[3]" />
            ) : (
              step
            )}
          </span>
          <span
            className={`text-base font-display font-normal uppercase tracking-wider ${
              isActive ? "text-ink" : "text-ink/60"
            }`}
          >
            {title}
          </span>
        </span>
        {isActive ? (
          <ChevronUp className="h-4 w-4 text-mute" />
        ) : (
          <ChevronDown className="h-4 w-4 text-mute" />
        )}
      </button>

      {isActive && (
        <div className="px-5 pb-6 pt-4 border-t border-hairline-soft/60 animate-in fade-in duration-300">
          {children}
        </div>
      )}
    </section>
  );
}

export function StepError({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <p role="alert" className="text-xs font-semibold text-sale font-sans">
      {message}
    </p>
  );
}

export const stepButtonClass =
  "rounded-full bg-ink hover:bg-charcoal text-canvas px-6 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer border-none h-11 shadow-sm font-sans";

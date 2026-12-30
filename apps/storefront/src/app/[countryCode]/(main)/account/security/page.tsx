import type { Metadata } from "next";
import { PasswordForm } from "@/feature/account";

export const metadata: Metadata = {
  title: "Security Settings",
};

export default function SecuritySettingsPage() {
  return (
    <div className="space-y-8">
      {/* Title */}
      <div className="pb-4 border-b border-hairline-soft">
        <h1 className="text-4xl font-display uppercase tracking-wider text-ink dark:text-canvas">
          Security Settings
        </h1>
        <p className="text-xs text-mute mt-1 font-sans">
          Change your password and keep your account secure.
        </p>
      </div>

      <PasswordForm />
    </div>
  );
}

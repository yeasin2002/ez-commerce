import { cn } from "@/lib/utils";

export type FormMessageValue = {
  type: "success" | "error";
  text: string;
} | null;

export function FormMessage({ message }: { message: FormMessageValue }) {
  if (!message) return null;

  return (
    <p
      role={message.type === "error" ? "alert" : "status"}
      className={cn(
        "text-xs font-semibold font-sans",
        message.type === "error" ? "text-sale" : "text-emerald-700",
      )}
    >
      {message.text}
    </p>
  );
}

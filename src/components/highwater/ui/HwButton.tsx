import { cn } from "@/lib/cn";

type HwButtonVariant = "primary" | "secondary" | "ghost" | "on-dark";

const VARIANT: Record<HwButtonVariant, string> = {
  primary:
    "bg-[var(--hw-navy)] text-white hover:bg-[var(--hw-navy-deep)] focus-visible:outline-[var(--hw-navy)]",
  secondary:
    "border border-[var(--hw-border)] bg-white text-[var(--hw-navy)] hover:border-[var(--hw-gold)]/50 focus-visible:outline-[var(--hw-navy)]",
  ghost:
    "text-[var(--hw-slate)] underline-offset-2 hover:underline focus-visible:outline-[var(--hw-navy)]",
  "on-dark":
    "bg-[var(--hw-ivory)] text-[var(--hw-navy)] hover:bg-white focus-visible:outline-white",
};

export function HwButton({
  variant = "primary",
  className,
  type = "button",
  children,
  ...rest
}: {
  variant?: HwButtonVariant;
  className?: string;
  children: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-12 items-center justify-center rounded-full px-5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45",
        VARIANT[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function hwLinkButtonClass(variant: HwButtonVariant = "primary") {
  return cn(
    "inline-flex min-h-12 items-center justify-center rounded-full px-5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
    VARIANT[variant],
  );
}

import { cn } from "@/lib/cn";

/**
 * Highwater CTA variants — `!text-*` beats `.hw-public { color: ink }` inheritance
 * that previously made navy-on-navy labels invisible.
 */
export type HwButtonVariant =
  | "primary"
  | "gold"
  | "secondary"
  | "ghost"
  | "on-dark"
  | "on-dark-secondary";

const VARIANT: Record<HwButtonVariant, string> = {
  primary:
    "border border-transparent bg-[var(--hw-navy)] !text-[var(--hw-white)] hover:bg-[var(--hw-navy-deep)] active:bg-[#08101c] focus-visible:outline-[var(--hw-navy)]",
  gold:
    "border border-transparent bg-[var(--hw-gold)] !text-[var(--hw-navy)] hover:bg-[color-mix(in_srgb,var(--hw-gold)_88%,#000)] active:bg-[color-mix(in_srgb,var(--hw-gold)_78%,#000)] focus-visible:outline-[var(--hw-gold)]",
  secondary:
    "border-2 border-[var(--hw-navy)] bg-[var(--hw-ivory)] !text-[var(--hw-navy)] hover:bg-[var(--hw-white)] active:bg-[color-mix(in_srgb,var(--hw-ivory)_80%,white)] focus-visible:outline-[var(--hw-navy)]",
  ghost:
    "border border-transparent bg-transparent !text-[var(--hw-navy)] underline-offset-2 hover:underline focus-visible:outline-[var(--hw-navy)]",
  "on-dark":
    "border border-transparent bg-[var(--hw-ivory)] !text-[var(--hw-navy)] hover:bg-[var(--hw-white)] active:bg-[color-mix(in_srgb,var(--hw-ivory)_90%,white)] focus-visible:outline-[var(--hw-champagne)]",
  "on-dark-secondary":
    "border-2 border-[var(--hw-champagne)] bg-[rgba(11,22,38,0.45)] !text-[var(--hw-ivory)] hover:bg-[rgba(11,22,38,0.62)] active:bg-[rgba(11,22,38,0.72)] focus-visible:outline-[var(--hw-champagne)]",
};

const BASE =
  "inline-flex min-h-12 min-w-[44px] items-center justify-center rounded-full px-5 text-sm font-semibold tracking-tight transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55";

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
      className={cn(BASE, VARIANT[variant], className)}
      {...rest}
    >
      {children}
    </button>
  );
}

export function hwLinkButtonClass(variant: HwButtonVariant = "primary") {
  return cn(BASE, VARIANT[variant]);
}

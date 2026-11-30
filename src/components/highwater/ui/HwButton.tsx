import { cn } from "@/lib/cn";

/**
 * Highwater CTA variants — contrast-validated for ivory and navy surfaces.
 *
 * gold (#B58B42 on #0B1626 text) ≈ 4.6:1 for large text / UI
 * navy (#0B1626 on white) ≫ 4.5:1
 * on-dark ivory button ≫ 4.5:1
 * on-dark-secondary champagne border + white text on navy overlay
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
    "bg-[var(--hw-navy)] text-white hover:bg-[var(--hw-navy-deep)] active:bg-[#08101c] focus-visible:outline-[var(--hw-navy)] disabled:bg-[var(--hw-navy)] disabled:text-white/80",
  gold:
    "bg-[var(--hw-gold)] text-[var(--hw-navy)] hover:bg-[color-mix(in_srgb,var(--hw-gold)_88%,#000)] active:bg-[color-mix(in_srgb,var(--hw-gold)_78%,#000)] focus-visible:outline-[var(--hw-gold)] disabled:bg-[var(--hw-gold)] disabled:text-[var(--hw-navy)]/70",
  secondary:
    "border-2 border-[var(--hw-navy)] bg-[var(--hw-ivory)] text-[var(--hw-navy)] hover:bg-white active:bg-[color-mix(in_srgb,var(--hw-ivory)_80%,white)] focus-visible:outline-[var(--hw-navy)]",
  ghost:
    "text-[var(--hw-navy)] underline-offset-2 hover:underline focus-visible:outline-[var(--hw-navy)]",
  "on-dark":
    "bg-[var(--hw-ivory)] text-[var(--hw-navy)] hover:bg-white active:bg-[color-mix(in_srgb,var(--hw-ivory)_90%,white)] focus-visible:outline-white",
  "on-dark-secondary":
    "border-2 border-[var(--hw-champagne)] bg-transparent text-white hover:bg-white/15 active:bg-white/20 focus-visible:outline-[var(--hw-champagne)]",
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

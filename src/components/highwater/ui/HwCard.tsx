import { cn } from "@/lib/cn";

export type HwCardVariant =
  | "ivory"
  | "white"
  | "navy"
  | "gold"
  | "quiz"
  | "scheduler"
  | "illustration";

const VARIANT: Record<HwCardVariant, string> = {
  ivory:
    "border-[var(--hw-border)] bg-[var(--hw-ivory)] text-[var(--hw-navy)] shadow-[var(--hw-shadow)]",
  white:
    "border-[var(--hw-border)] bg-white text-[var(--hw-navy)] shadow-[var(--hw-shadow)]",
  navy: "border-transparent bg-[var(--hw-navy)] text-[var(--hw-ivory)] shadow-[var(--hw-shadow-lg)]",
  gold: "border-[var(--hw-gold)]/35 bg-white text-[var(--hw-navy)] shadow-[var(--hw-shadow)] ring-1 ring-[var(--hw-champagne)]/60",
  quiz: "border-[var(--hw-border)] bg-white text-[var(--hw-navy)] shadow-[var(--hw-shadow)] transition hover:border-[var(--hw-gold)]/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hw-navy)] data-[selected=true]:border-[var(--hw-gold)] data-[selected=true]:bg-[color-mix(in_srgb,var(--hw-champagne)_28%,white)] data-[selected=true]:ring-1 data-[selected=true]:ring-[var(--hw-gold)]",
  scheduler:
    "border-[var(--hw-border)] bg-white text-[var(--hw-navy)] shadow-[var(--hw-shadow)]",
  illustration:
    "overflow-hidden border-[var(--hw-border)] bg-[linear-gradient(160deg,var(--hw-ivory)_0%,white_55%,color-mix(in_srgb,var(--hw-champagne)_35%,white)_100%)] text-[var(--hw-navy)] shadow-[var(--hw-shadow)]",
};

/**
 * Reusable Highwater public-site cards.
 * Corner radii 16–24px; thin gold-toned borders; restrained shadows.
 */
export function HwCard({
  variant = "white",
  className,
  selected,
  as = "div",
  children,
  ...rest
}: {
  variant?: HwCardVariant;
  className?: string;
  selected?: boolean;
  as?: "div" | "article" | "section" | "button" | "form" | "li";
  children: React.ReactNode;
} & Record<string, unknown>) {
  const classes = cn(
    "rounded-[18px] border p-5 md:p-6",
    VARIANT[variant],
    className,
  );
  const props = {
    className: classes,
    "data-selected": selected ? "true" : undefined,
    ...rest,
  };

  switch (as) {
    case "button":
      return <button {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}>{children}</button>;
    case "form":
      return <form {...(props as React.FormHTMLAttributes<HTMLFormElement>)}>{children}</form>;
    case "article":
      return <article {...(props as React.HTMLAttributes<HTMLElement>)}>{children}</article>;
    case "section":
      return <section {...(props as React.HTMLAttributes<HTMLElement>)}>{children}</section>;
    case "li":
      return <li {...(props as React.LiHTMLAttributes<HTMLLIElement>)}>{children}</li>;
    default:
      return <div {...(props as React.HTMLAttributes<HTMLDivElement>)}>{children}</div>;
  }
}

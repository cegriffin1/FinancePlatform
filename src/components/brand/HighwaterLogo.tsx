import Image from "next/image";
import { cn } from "@/lib/cn";

export type HighwaterLogoVariant =
  | "horizontal"
  | "horizontal-dark"
  | "stacked"
  | "monogram"
  | "monogram-light"
  | "nav"
  | "nav-mobile"
  | "footer";

/**
 * Authoritative Highwater Capital logo variants derived from
 * `public/brand/highwater/highwater-capital-original.png`.
 * Do not substitute simplified SVG recreations.
 */
const ASSETS: Record<
  Exclude<HighwaterLogoVariant, "nav" | "nav-mobile">,
  { src: string; width: number; height: number; alt: string }
> = {
  horizontal: {
    src: "/brand/highwater/logo-nav.png",
    width: 280,
    height: 145,
    alt: "Highwater Capital",
  },
  "horizontal-dark": {
    // Same original mark — works on navy via gold bevels/wave; no redraw.
    src: "/brand/highwater/logo-footer.png",
    width: 240,
    height: 124,
    alt: "Highwater Capital",
  },
  stacked: {
    src: "/brand/highwater/logo-stacked.png",
    width: 400,
    height: 207,
    alt: "Highwater Capital",
  },
  monogram: {
    src: "/brand/highwater/logo-monogram.png",
    width: 724,
    height: 236,
    alt: "Highwater Capital",
  },
  "monogram-light": {
    src: "/brand/highwater/logo-monogram.png",
    width: 724,
    height: 236,
    alt: "Highwater Capital",
  },
  footer: {
    src: "/brand/highwater/logo-footer.png",
    width: 240,
    height: 124,
    alt: "Highwater Capital",
  },
};

export function HighwaterLogo({
  variant = "nav",
  className,
  priority = false,
}: {
  variant?: HighwaterLogoVariant;
  className?: string;
  priority?: boolean;
}) {
  if (variant === "nav" || variant === "nav-mobile") {
    const mobile = variant === "nav-mobile";
    return (
      <Image
        src={
          mobile
            ? "/brand/highwater/logo-nav-mobile.png"
            : "/brand/highwater/logo-nav.png"
        }
        alt="Highwater Capital"
        width={mobile ? 176 : 280}
        height={mobile ? 91 : 145}
        className={cn(
          "h-auto w-auto",
          mobile
            ? "h-11 max-h-11 w-auto max-w-[160px]"
            : "h-12 max-h-12 w-auto max-w-[200px] md:h-14 md:max-h-14 md:max-w-[240px]",
          className,
        )}
        priority={priority}
      />
    );
  }

  const asset = ASSETS[variant];
  return (
    <Image
      src={asset.src}
      alt={asset.alt}
      width={asset.width}
      height={asset.height}
      className={cn("h-auto w-auto", className)}
      priority={priority}
    />
  );
}

/** H monogram from the original logo (for compact contexts). */
export function HighwaterMonogram({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/highwater/logo-monogram.png"
      alt=""
      width={80}
      height={26}
      className={cn("h-8 w-auto", className)}
      aria-hidden
    />
  );
}

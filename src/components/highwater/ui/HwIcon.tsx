import {
  BookOpen,
  BriefcaseBusiness,
  CalendarCheck,
  ChartNoAxesCombined,
  CircleCheck,
  Droplets,
  HeartPulse,
  Landmark,
  LockKeyhole,
  MapPin,
  PhoneCall,
  ShieldCheck,
  TrendingUp,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";

export const HW_ICONS = {
  retirementGrowth: ChartNoAxesCombined,
  principalProtection: ShieldCheck,
  retirementIncome: Wallet,
  legacyPlanning: UsersRound,
  lifeInsurance: HeartPulse,
  consultation: CalendarCheck,
  calendarCheck: CalendarCheck,
  phoneCall: PhoneCall,
  bookOpen: BookOpen,
  stateSelection: MapPin,
  employment: BriefcaseBusiness,
  retirementAssets: Landmark,
  liquidity: Droplets,
  inflation: TrendingUp,
  privacy: LockKeyhole,
  completed: CircleCheck,
} as const;

export type HwIconName = keyof typeof HW_ICONS;

const SIZE = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
  xl: "h-8 w-8",
} as const;

/**
 * Semantic Highwater iconography — Lucide, navy outlines, optional champagne wells.
 */
export function HwIcon({
  name,
  size = "md",
  className,
  well = false,
  label,
}: {
  name: HwIconName;
  size?: keyof typeof SIZE;
  className?: string;
  well?: boolean;
  label?: string;
}) {
  const Icon = HW_ICONS[name] as LucideIcon;
  const icon = (
    <Icon
      className={cn(
        SIZE[size],
        "stroke-[1.75] text-[var(--hw-navy)]",
        className,
      )}
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      aria-label={label}
    />
  );

  if (!well) return icon;

  return (
    <span
      className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--hw-border)] bg-[color-mix(in_srgb,var(--hw-champagne)_32%,white)] text-[var(--hw-navy)]"
      aria-hidden={label ? undefined : true}
    >
      <Icon
        className={cn(SIZE[size], "stroke-[1.75] text-[var(--hw-gold-accessible)]")}
        aria-hidden
      />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}

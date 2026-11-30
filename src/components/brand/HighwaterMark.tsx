import { HighwaterMonogram } from "@/components/brand/HighwaterLogo";
import { cn } from "@/lib/cn";

/** Compact original-logo monogram for Highwater consumer surfaces. */
export function HighwaterMark({ className }: { className?: string }) {
  return <HighwaterMonogram className={cn(className)} />;
}

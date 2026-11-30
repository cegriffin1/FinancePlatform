import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";

export function HighwaterSimplePage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <HighwaterPublicShell>
      <div className="mx-auto max-w-[820px] px-5 py-14 md:py-20">
        <p className="hw-label">Highwater Capital</p>
        <h1 className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl">
          {title}
        </h1>
        <div className="mt-6 space-y-4 text-base leading-relaxed text-[var(--hw-slate)]">
          {children}
        </div>
      </div>
    </HighwaterPublicShell>
  );
}

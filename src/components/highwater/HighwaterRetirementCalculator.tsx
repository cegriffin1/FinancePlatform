"use client";

import { useId, useMemo, useState } from "react";

type Inputs = {
  currentSavings: number;
  monthlyContribution: number;
  years: number;
  annualRatePct: number;
};

/** End-of-month contribution, compounded monthly. */
function projectSavings(input: Inputs) {
  const months = Math.max(0, Math.round(input.years * 12));
  const r = input.annualRatePct / 100 / 12;
  let balance = Math.max(0, input.currentSavings);
  const contribution = Math.max(0, input.monthlyContribution);
  const yearly: Array<{ year: number; balance: number }> = [
    { year: 0, balance },
  ];
  for (let m = 1; m <= months; m++) {
    balance = balance * (1 + r) + contribution;
    if (m % 12 === 0 || m === months) {
      yearly.push({ year: m / 12, balance });
    }
  }
  const contributionsTotal = contribution * months;
  const growth = Math.max(0, balance - input.currentSavings - contributionsTotal);
  return {
    futureValue: balance,
    contributionsTotal,
    growth,
    yearly,
  };
}

function money(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}

function SliderField({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (n: number) => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-[var(--hw-navy)]">
          {label}
        </label>
        <input
          type="number"
          className="w-28 rounded-lg border border-[var(--hw-border)] bg-white px-2 py-1 text-right text-sm text-[var(--hw-navy)]"
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          step={step}
          aria-label={`${label} numeric`}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        className="mt-3 w-full accent-[var(--hw-gold-accessible)]"
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <p className="mt-1 text-xs text-[var(--hw-slate)]">{display}</p>
    </div>
  );
}

export function HighwaterRetirementCalculator() {
  const baseId = useId();
  const [currentSavings, setCurrentSavings] = useState(150000);
  const [monthlyContribution, setMonthlyContribution] = useState(500);
  const [years, setYears] = useState(15);
  const [annualRatePct, setAnnualRatePct] = useState(5);

  const result = useMemo(
    () =>
      projectSavings({
        currentSavings,
        monthlyContribution,
        years,
        annualRatePct,
      }),
    [currentSavings, monthlyContribution, years, annualRatePct],
  );

  const maxY = Math.max(...result.yearly.map((p) => p.balance), 1);
  const chartW = 560;
  const chartH = 180;
  const pad = 12;
  const points = result.yearly
    .map((p, i) => {
      const x =
        pad +
        (i / Math.max(1, result.yearly.length - 1)) * (chartW - pad * 2);
      const y =
        chartH - pad - (p.balance / maxY) * (chartH - pad * 2);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <section
      className="bg-white"
      aria-labelledby={`${baseId}-heading`}
    >
      <div className="mx-auto max-w-[1180px] px-5 py-16 md:py-20">
      <p className="hw-label">Illustrative calculator</p>
      <h2
        id={`${baseId}-heading`}
        className="mt-3 max-w-3xl text-3xl text-[var(--hw-navy)] md:text-4xl"
      >
        What could your retirement savings look like?
      </h2>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--hw-slate)]">
        Adjust the inputs to explore a hypothetical savings path. Results stay
        on your device and are for education only.
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-6 rounded-2xl border border-[var(--hw-border)] bg-white/90 p-6 shadow-[var(--hw-shadow)]">
          <SliderField
            id={`${baseId}-savings`}
            label="Current retirement savings"
            value={currentSavings}
            min={0}
            max={2000000}
            step={1000}
            display={money(currentSavings)}
            onChange={setCurrentSavings}
          />
          <SliderField
            id={`${baseId}-monthly`}
            label="Monthly contributions"
            value={monthlyContribution}
            min={0}
            max={10000}
            step={50}
            display={money(monthlyContribution)}
            onChange={setMonthlyContribution}
          />
          <SliderField
            id={`${baseId}-years`}
            label="Years until retirement"
            value={years}
            min={1}
            max={40}
            step={1}
            display={`${years} years`}
            onChange={setYears}
          />
          <SliderField
            id={`${baseId}-rate`}
            label="Hypothetical annual growth rate"
            value={annualRatePct}
            min={0}
            max={10}
            step={0.25}
            display={`${annualRatePct.toFixed(2)}%`}
            onChange={setAnnualRatePct}
          />
        </div>

        <div className="rounded-2xl border border-[var(--hw-border)] bg-[linear-gradient(180deg,white,color-mix(in_srgb,var(--hw-ivory)_70%,white))] p-6 shadow-[var(--hw-shadow)]">
          <p className="text-sm font-semibold text-[var(--hw-slate)]">
            Illustrative future savings
          </p>
          <p className="mt-2 text-4xl text-[var(--hw-navy)]">
            {money(result.futureValue)}
          </p>
          <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-[var(--hw-slate)]">Starting savings</dt>
              <dd className="mt-1 font-semibold text-[var(--hw-navy)]">
                {money(currentSavings)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--hw-slate)]">Contributions</dt>
              <dd className="mt-1 font-semibold text-[var(--hw-navy)]">
                {money(result.contributionsTotal)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--hw-slate)]">Hypothetical growth</dt>
              <dd className="mt-1 font-semibold text-[var(--hw-navy)]">
                {money(result.growth)}
              </dd>
            </div>
          </dl>

          <div className="mt-8 overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-auto w-full min-w-[280px]"
              role="img"
              aria-label="Projected savings over time"
            >
              <polyline
                fill="none"
                stroke="var(--hw-gold-accessible)"
                strokeWidth="3"
                points={points}
              />
              {result.yearly.map((p, i) => {
                const x =
                  pad +
                  (i / Math.max(1, result.yearly.length - 1)) *
                    (chartW - pad * 2);
                const y =
                  chartH - pad - (p.balance / maxY) * (chartH - pad * 2);
                return (
                  <circle
                    key={p.year}
                    cx={x}
                    cy={y}
                    r="3.5"
                    fill="var(--hw-navy)"
                  />
                );
              })}
            </svg>
          </div>

          <details className="mt-6 text-sm text-[var(--hw-slate)]">
            <summary className="cursor-pointer font-semibold text-[var(--hw-navy)]">
              Annual projection &amp; assumptions
            </summary>
            <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto text-xs">
              {result.yearly.map((p) => (
                <li key={p.year} className="flex justify-between gap-4">
                  <span>Year {Math.round(p.year)}</span>
                  <span>{money(p.balance)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-relaxed">
              Assumptions: monthly compounding; contributions applied at the end
              of each month; constant hypothetical growth rate; no taxes, fees,
              inflation adjustments, withdrawals, or market sequence risk. A 0%
              growth rate shows contributions alone. Results are hypothetical and
              not guaranteed. This is not an insurance illustration, product
              recommendation, or guaranteed retirement income projection. Taxes,
              fees, inflation, and market fluctuations may affect actual
              outcomes.
            </p>
          </details>
        </div>
      </div>
      </div>
    </section>
  );
}

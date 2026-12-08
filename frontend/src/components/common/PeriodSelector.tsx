import { PERIOD_OPTIONS, type PeriodPreset } from "@/lib/constants";

interface PeriodSelectorProps {
  value: PeriodPreset;
  onChange: (value: PeriodPreset) => void;
}

export function PeriodSelector({ value, onChange }: PeriodSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Selecionar período de monitoramento"
      className="inline-flex flex-wrap items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1"
    >
      {PERIOD_OPTIONS.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              active
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

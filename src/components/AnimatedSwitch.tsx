import {useState} from 'react';
import {Check, Minus} from 'lucide-react';

interface AnimatedSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  accent?: 'emerald' | 'orange' | 'sky' | 'amber' | 'violet';
  disabled?: boolean;
}

const ACCENT_TRACK: Record<NonNullable<AnimatedSwitchProps['accent']>, string> = {
  emerald: 'bg-emerald-500 shadow-[0_0_16px_rgba(16,185,129,0.5)] border-emerald-300/50',
  orange: 'bg-orange-500 shadow-[0_0_16px_rgba(249,115,22,0.5)] border-orange-300/50',
  sky: 'bg-sky-500 shadow-[0_0_16px_rgba(14,165,233,0.5)] border-sky-300/50',
  amber: 'bg-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.5)] border-amber-200/60',
  violet: 'bg-violet-500 shadow-[0_0_16px_rgba(139,92,246,0.5)] border-violet-300/50',
};

const ACCENT_RIPPLE: Record<NonNullable<AnimatedSwitchProps['accent']>, string> = {
  emerald: 'bg-emerald-400/55',
  orange: 'bg-orange-400/55',
  sky: 'bg-sky-400/55',
  amber: 'bg-amber-300/60',
  violet: 'bg-violet-400/55',
};

const ACCENT_ICON: Record<NonNullable<AnimatedSwitchProps['accent']>, string> = {
  emerald: 'text-emerald-600',
  orange: 'text-orange-600',
  sky: 'text-sky-600',
  amber: 'text-amber-700',
  violet: 'text-violet-600',
};

export function AnimatedSwitch({
  checked,
  onChange,
  label,
  accent = 'emerald',
  disabled = false,
}: AnimatedSwitchProps) {
  const [pulseKey, setPulseKey] = useState(0);
  const [pressed, setPressed] = useState(false);

  const handleToggle = () => {
    if (disabled) return;
    setPulseKey((k) => k + 1);
    onChange(!checked);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={handleToggle}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      className={`relative inline-flex h-[31px] w-[52px] shrink-0 cursor-pointer items-center rounded-full border p-[3px] transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed ${
        checked
          ? ACCENT_TRACK[accent]
          : 'border-white/15 bg-white/[0.12] shadow-inner'
      }`}
    >
      {/* Radial glow burst on toggle */}
      {pulseKey > 0 && (
        <span
          key={pulseKey}
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 h-6 w-6 rounded-full ${
            checked
              ? `left-[36px] switch-ripple-on ${ACCENT_RIPPLE[accent]}`
              : 'left-[16px] switch-ripple-off bg-zinc-300/40'
          }`}
        />
      )}

      {/* Morphing spring thumb */}
      <span
        className={`relative z-10 flex h-[23px] items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          pressed ? 'w-[28px]' : 'w-[23px]'
        } ${
          checked
            ? pressed
              ? 'translate-x-[16px]'
              : 'translate-x-[21px]'
            : 'translate-x-0'
        }`}
      >
        <span key={`${pulseKey}-${checked ? 'on' : 'off'}`} className="switch-icon-pop flex items-center justify-center">
          {checked ? (
            <Check className={`h-3 w-3 stroke-[3] ${ACCENT_ICON[accent]}`} />
          ) : (
            <Minus className="h-3 w-3 stroke-[3] text-zinc-400" />
          )}
        </span>
      </span>
    </button>
  );
}

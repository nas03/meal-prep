interface Props {
  value: number;
  target: number | null;
  size?: number;
}

/** A conic-gradient calorie ring: fill (herb.lighter) vs translucent track, with
 *  the total and target in the center. */
export function CalorieRing({ value, target, size = 104 }: Props) {
  const pct = target ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <div
        className="absolute inset-0 rounded-full"
        style={{ background: `conic-gradient(#9FE0AE ${pct * 3.6}deg, rgba(255,255,255,.14) 0)` }}
      />
      <div className="absolute inset-[10px] rounded-full bg-herb-deep grid place-items-center text-center">
        <div>
          <div className="font-display text-[22px] font-medium text-white leading-none">
            {value.toLocaleString()}
          </div>
          <div className="text-[9px] uppercase tracking-wider text-white/60 mt-1">/ {target ?? '—'} kcal</div>
        </div>
      </div>
    </div>
  );
}

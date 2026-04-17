interface CapacityDonutProps {
  used: number;
  total: number;
  size?: number;
}

export function CapacityDonut({ used, total, size = 88 }: CapacityDonutProps) {
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0;
  const radius = 36;
  const stroke = 8;
  const c = 2 * Math.PI * radius;
  const offset = c - (pct / 100) * c;

  // color based on usage
  const colorVar =
    pct >= 90 ? "var(--destructive)" : pct >= 75 ? "var(--warning)" : "var(--primary)";

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 88 88" className="-rotate-90">
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={stroke}
        />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke={`hsl(${colorVar})`}
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 600ms ease, stroke 300ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-numeric text-base font-semibold">{pct.toFixed(0)}%</span>
        <span className="mt-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">usado</span>
      </div>
    </div>
  );
}

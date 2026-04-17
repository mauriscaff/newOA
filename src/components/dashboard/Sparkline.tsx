import { Area, AreaChart, ResponsiveContainer } from "recharts";

interface SparklineProps {
  data: { t: string; v: number }[];
  color?: string; // hsl token name without hsl()
  height?: number;
}

export function Sparkline({ data, color = "var(--primary)", height = 40 }: SparklineProps) {
  const id = `spark-${Math.random().toString(36).slice(2, 8)}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={`hsl(${color})`} stopOpacity={0.45} />
            <stop offset="100%" stopColor={`hsl(${color})`} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area
          type="monotone"
          dataKey="v"
          stroke={`hsl(${color})`}
          strokeWidth={1.5}
          fill={`url(#${id})`}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

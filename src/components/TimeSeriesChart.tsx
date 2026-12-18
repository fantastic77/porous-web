import { useMemo, useState } from "react";
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

export interface Series {
  name: string;
  values: number[];
  color: string;
  dashed?: boolean;
  width?: number;
}

interface TimeSeriesChartProps {
  timesHours: number[];
  series: Series[];
  yLabel: string;
  height?: number;
}

const fmt = (v: number) => Number(v.toPrecision(4));

/** Часові ряди з вибором періоду: увесь розрахунок або остання доба. */
export default function TimeSeriesChart({ timesHours, series, yLabel, height = 340 }: TimeSeriesChartProps) {
  const [period, setPeriod] = useState<"all" | "last">("all");
  const total = timesHours[timesHours.length - 1];

  const data = useMemo(() => {
    const from = period === "last" ? Math.max(total - 24, 0) : 0;
    const rows = [];
    for (let k = 0; k < timesHours.length; k++) {
      if (timesHours[k] < from - 1e-9) continue;
      const row: Record<string, number> = { t: timesHours[k] };
      series.forEach((s, j) => { row[`s${j}`] = s.values[k]; });
      rows.push(row);
    }
    return rows;
  }, [timesHours, series, period, total]);

  // Поділки осі часу: щодоби для всього періоду, кожні 3 год для останньої доби
  const inDays = period === "all";
  const ticks = useMemo(() => {
    const result: number[] = [];
    const step = inDays ? 24 * Math.max(1, Math.ceil(total / 24 / 15)) : 3;
    const from = inDays ? 0 : Math.max(total - 24, 0);
    for (let t = from; t <= total + 1e-9; t += step) result.push(t);
    return result;
  }, [inDays, total]);
  const tickFormatter = (t: number) => {
    if (inDays) return String(fmt(t / 24));
    const hour = t % 24;
    return String(fmt(hour === 0 && t >= total - 1e-9 ? 24 : hour));
  };

  return (
    <div className="chart">
      <div className="chart-toolbar">
        <label>
          Період:{" "}
          <select value={period} onChange={(e) => setPeriod(e.target.value as "all" | "last")}>
            <option value="all">увесь розрахунок</option>
            <option value="last">остання доба</option>
          </select>
        </label>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]}
            ticks={ticks} tickFormatter={tickFormatter}
            label={{ value: inDays ? "t, діб" : "година доби", position: "insideBottom", offset: -10 }} />
          <YAxis domain={["auto", "auto"]} tickFormatter={(v) => String(fmt(v))}
            label={{ value: yLabel, angle: -90, position: "insideLeft" }} />
          <Tooltip formatter={(v) => fmt(Number(v))}
            labelFormatter={(t) => `t = ${fmt(Number(t))} год (доба ${Math.floor(Number(t) / 24) + 1})`} />
          <Legend verticalAlign="top" />
          {series.map((s, j) => (
            <Line key={j} dataKey={`s${j}`} name={s.name} stroke={s.color}
              strokeWidth={s.width ?? 1.5} strokeDasharray={s.dashed ? "5 4" : undefined}
              dot={false} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

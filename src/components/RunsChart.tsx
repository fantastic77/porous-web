import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

export interface RunCurve {
  id: number;
  name: string;
  timesHours: number[];
  values: number[];
}

/** Кольори для кривих різних розрахунків. */
export const RUN_COLORS = [
  "#1f2328", "#cf222e", "#1f6feb", "#1a7f37", "#d4a72c", "#8250df", "#bc4c00", "#0a7c8c",
];

const fmt = (v: number) => Number(v.toPrecision(4));

/** Криві кількох розрахунків на одному графіку (кожна — зі своїми моментами часу). */
export default function RunsChart({ runs, yLabel, height = 320 }:
  { runs: RunCurve[]; yLabel: string; height?: number }) {
  const maxHours = Math.max(...runs.map((r) => r.timesHours[r.timesHours.length - 1] ?? 0));
  const ticks: number[] = [];
  const step = 24 * Math.max(1, Math.ceil(maxHours / 24 / 15));
  for (let t = 0; t <= maxHours + 1e-9; t += step) ticks.push(t);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="t" type="number" domain={[0, maxHours]} ticks={ticks}
          tickFormatter={(t) => String(fmt(t / 24))}
          label={{ value: "t, діб", position: "insideBottom", offset: -10 }} allowDuplicatedCategory={false} />
        <YAxis tickFormatter={(v) => String(fmt(v))}
          label={{ value: yLabel, angle: -90, position: "insideLeft" }} />
        <Tooltip formatter={(v) => fmt(Number(v))}
          labelFormatter={(t) => `t = ${fmt(Number(t) / 24)} діб`} />
        <Legend verticalAlign="top" />
        {runs.map((run, j) => (
          <Line key={run.id} name={run.name} dataKey="v" stroke={RUN_COLORS[j % RUN_COLORS.length]}
            strokeWidth={2} dot={false} isAnimationActive={false}
            data={run.timesHours.map((t, k) => ({ t, v: run.values[k] }))} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

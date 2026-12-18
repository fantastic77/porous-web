import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

/** Округлення для підписів на графіку. */
const fmt = (v: number) => Number(v.toPrecision(4));
/** Те саме, але як текст — для підписів осей. */
const tick = (v: number) => String(fmt(v));

/** «Круглий» крок осі: 1, 2 або 5, помножене на степінь 10. */
function niceStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(rough));
  const m = rough / power;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * power;
}

interface SolutionChartProps {
  x: number[];                 // координати вузлів
  times: number[];             // моменти часу профілів
  u: number[][];               // u[k][i] — значення у вузлі i в момент times[k]
  xLabel?: string;
  uLabel?: string;
  timeLabel?: (t: number) => string;   // підпис моменту часу
  vertical?: boolean;          // true — вісь x вертикальна, напрямлена вниз (профіль ґрунту)
  height?: number;
}

/** Графік профілю u(x) у вибраний момент часу з повзунком і анімацією. */
export default function SolutionChart({
  x, times, u, xLabel = "x", uLabel = "u",
  timeLabel = (t) => `t = ${fmt(t)}`, vertical = false, height = 380,
}: SolutionChartProps) {
  const last = times.length - 1;
  const [k, setK] = useState(last);
  const [playing, setPlaying] = useState(false);

  // Новий розв'язок — показуємо останній момент часу
  useEffect(() => {
    setK(times.length - 1);
    setPlaying(false);
  }, [times, u]);

  // Анімація: кожні 100 мс переходимо до наступного моменту часу
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setK((current) => {
        if (current >= last) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [playing, last]);

  // Межі осі u за всіма моментами часу, щоб графік не «стрибав».
  // Округлюємо їх до «круглого» кроку, щоб підписи осі були зручні.
  const [uMin, uMax, uTicks] = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const row of u) for (const v of row) { if (v < lo) lo = v; if (v > hi) hi = v; }
    if (hi === lo) { lo -= 1; hi += 1; }
    const step = niceStep((hi - lo) / 5);
    const from = Math.floor(lo / step) * step;
    const to = Math.ceil(hi / step) * step;
    const ticks: number[] = [];
    for (let v = from; v <= to + step / 2; v += step) ticks.push(fmt(v));
    return [from, to, ticks];
  }, [u]);

  const data = x.map((xi, i) => ({ x: xi, initial: u[0][i], current: u[k][i] }));

  const play = () => {
    if (k >= last) setK(0);
    setPlaying(!playing);
  };

  const lines = [
    <Line key="initial" dataKey="initial" name={timeLabel(times[0])} stroke="#9aa5b1"
      strokeDasharray="5 4" dot={false} isAnimationActive={false} />,
    <Line key="current" dataKey="current" name={timeLabel(times[k])} stroke="#1f6feb"
      strokeWidth={2} dot={false} isAnimationActive={false} />,
  ];

  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height={height}>
        {vertical ? (
          // Профіль ґрунту: глибина по вертикалі, вниз
          <LineChart data={data} layout="vertical" margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" domain={[uMin, uMax]} ticks={uTicks} tickFormatter={tick}
              label={{ value: uLabel, position: "insideBottom", offset: -10 }} />
            <YAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]}
              tickFormatter={tick} label={{ value: xLabel, angle: -90, position: "insideLeft" }} />
            <Tooltip formatter={(v) => fmt(Number(v))} labelFormatter={(v) => `${xLabel}: ${fmt(Number(v))}`} />
            <Legend verticalAlign="top" />
            {lines}
          </LineChart>
        ) : (
          <LineChart data={data} margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} tickFormatter={tick}
              label={{ value: xLabel, position: "insideBottom", offset: -10 }} />
            <YAxis domain={[uMin, uMax]} ticks={uTicks} tickFormatter={tick}
              label={{ value: uLabel, angle: -90, position: "insideLeft" }} />
            <Tooltip formatter={(v) => fmt(Number(v))} labelFormatter={(v) => `${xLabel} = ${fmt(Number(v))}`} />
            <Legend verticalAlign="top" />
            {lines}
          </LineChart>
        )}
      </ResponsiveContainer>

      <div className="time-controls">
        <button type="button" onClick={play}>{playing ? "Пауза" : "Відтворити"}</button>
        <input type="range" min={0} max={last} value={k}
          onChange={(e) => { setPlaying(false); setK(Number(e.target.value)); }} />
        <span className="time-label">{timeLabel(times[k])}</span>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { HeatSolution } from "../api";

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

/** Графік профілю u(x) у вибраний момент часу з повзунком і анімацією. */
export default function SolutionChart({ solution }: { solution: HeatSolution }) {
  const last = solution.times.length - 1;
  const [k, setK] = useState(last);
  const [playing, setPlaying] = useState(false);

  // Новий розв'язок — показуємо останній момент часу
  useEffect(() => {
    setK(solution.times.length - 1);
    setPlaying(false);
  }, [solution]);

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
  const [uMin, uMax] = useMemo(() => {
    const all = solution.u.flat();
    const lo = Math.min(...all);
    const hi = Math.max(...all);
    if (hi === lo) return [lo - 1, hi + 1];
    const step = niceStep((hi - lo) / 5);
    return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
  }, [solution]);

  const data = solution.x.map((x, i) => ({
    x,
    initial: solution.u[0][i],
    current: solution.u[k][i],
  }));

  const play = () => {
    if (k >= last) setK(0);
    setPlaying(!playing);
  };

  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height={380}>
        <LineChart data={data} margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} tickFormatter={tick}
            label={{ value: "x", position: "insideBottom", offset: -10 }} />
          <YAxis domain={[uMin, uMax]} tickFormatter={tick}
            label={{ value: "u", angle: -90, position: "insideLeft" }} />
          <Tooltip formatter={(v) => fmt(Number(v))} labelFormatter={(x) => `x = ${fmt(Number(x))}`} />
          <Legend verticalAlign="top" />
          <Line dataKey="initial" name="t = 0" stroke="#9aa5b1" strokeDasharray="5 4"
            dot={false} isAnimationActive={false} />
          <Line dataKey="current" name={`t = ${fmt(solution.times[k])}`} stroke="#1f6feb"
            strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>

      <div className="time-controls">
        <button type="button" onClick={play}>{playing ? "Пауза" : "Відтворити"}</button>
        <input type="range" min={0} max={last} value={k}
          onChange={(e) => { setPlaying(false); setK(Number(e.target.value)); }} />
        <span className="time-label">t = {fmt(solution.times[k])}</span>
      </div>
    </div>
  );
}

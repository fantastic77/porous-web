import { useState } from "react";
import {
  MATERIAL_NAMES, resultUrl, solveMulchHeat, type MulchHeatProblem, type MulchHeatSolution,
} from "../api";
import MulchForm from "../components/MulchForm";
import SolutionChart from "../components/SolutionChart";
import TimeSeriesChart, { type Series } from "../components/TimeSeriesChart";

/** Польовий сценарій статті: солома 5 см, 10 діб. */
const FIELD_SCENARIO: MulchHeatProblem = {
  depth: 1,
  n_elements: 60,
  first_element: 0.001,
  h_top: -1.5,
  material: "straw",
  thickness: 0.05,
  air_temperature_mean: 22,
  air_temperature_amplitude: 10,
  humidity_mean: 0.55,
  humidity_amplitude: 0.25,
  phase_hours: 9,
  alpha: 15,
  T_top: 18,
  T_gradient: -3,
  T_bottom: 15,
  days: 10,
  scheme: "crank-nicolson",
  output_interval_minutes: 30,
  profile_interval_hours: 1,
  series_depths: [0.05],
};

/** Короткий підсумок розрахунку для таблиці порівняння. */
interface RunSummary {
  id: number;
  label: string;
  resultFile: string | null;
  depthCm: number;
  rMin: number;
  rMax: number;
  range: number;
  t0Min: number;
  t0Max: number;
  steps: number;
  iterations: number;
}

const f = (v: number, digits = 2) => v.toFixed(digits);

function describe(problem: MulchHeatProblem): string {
  if (problem.material === "none" || problem.thickness === 0) return "Без мульчі";
  return `${MATERIAL_NAMES[problem.material]} ${Number((problem.thickness * 100).toPrecision(6))} см`;
}

/** Підпис моменту часу для профілю: години й доба. */
const profileTimeLabel = (t: number) => {
  const day = Math.floor(t / 24) + 1;
  const hour = t - 24 * (day - 1);
  return t === 0 ? "t = 0" : `t = ${Number(t.toFixed(2))} год (доба ${hour === 0 ? day - 1 : day}, ${hour === 0 ? 24 : Number(hour.toFixed(2))} год)`;
};

export default function MulchPage() {
  const [problem, setProblem] = useState<MulchHeatProblem>(FIELD_SCENARIO);
  const [solution, setSolution] = useState<MulchHeatSolution | null>(null);
  const [solvedProblem, setSolvedProblem] = useState<MulchHeatProblem | null>(null);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await solveMulchHeat(problem);
      setSolution(result);
      setSolvedProblem(problem);
      const s = result.summary;
      setRuns((previous) => [...previous, {
        id: Date.now(),
        resultFile: result.result_file,
        label: describe(problem),
        depthCm: Number(((problem.series_depths[0] ?? 0) * 100).toPrecision(6)),
        rMin: s.thermal_resistance_min,
        rMax: s.thermal_resistance_max,
        range: s.depth_T_range[0] ?? NaN,
        t0Min: s.surface_T_min,
        t0Max: s.surface_T_max,
        steps: result.steps,
        iterations: result.mean_iterations,
      }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const hasMulch = solvedProblem !== null && solvedProblem.material !== "none"
    && solvedProblem.thickness > 0;

  const series: Series[] = solution ? [
    { name: "T_a (повітря)", values: solution.air_temperature, color: "#9aa5b1", dashed: true },
    ...(hasMulch ? [{ name: "T_m (поверхня мульчі)", values: solution.mulch_surface_temperature,
      color: "#d4a72c" }] : []),
    { name: "T(0) (поверхня ґрунту)", values: solution.surface_temperature, color: "#cf222e", width: 2 },
    ...solution.series.map((s, j) => ({
      name: `T на ${Number((s.depth * 100).toPrecision(6))} см`, values: s.T,
      color: ["#1f6feb", "#8250df", "#1a7f37", "#0a7c8c", "#bc4c00"][j % 5], width: 2,
    })),
  ] : [];

  return (
    <main>
      <aside className="panel">
        <MulchForm problem={problem} onChange={setProblem} onSubmit={run} loading={loading} />
        <button type="button" className="secondary" onClick={() => setProblem(FIELD_SCENARIO)}>
          Польовий сценарій статті
        </button>
      </aside>

      <section className="results-column">
        <div className="panel results">
          <div className="panel-header">
            <h2>Результати{solvedProblem && `: ${describe(solvedProblem)}`}</h2>
            {solution?.result_file && (
              <a className="button-link" href={resultUrl(solution.result_file)} download>
                Завантажити Excel
              </a>
            )}
          </div>
          {error && <pre className="error">{error}</pre>}
          {!solution && !error && (
            <p className="placeholder">
              Задайте параметри й натисніть «Розрахувати». Розрахунок 10 діб триває кілька секунд.
            </p>
          )}
          {solution && (
            <>
              <div className="cards">
                <div className="card">
                  <span>R_T, м²·К/Вт</span>
                  <strong>{f(solution.summary.thermal_resistance_min, 3)}…{f(solution.summary.thermal_resistance_max, 3)}</strong>
                </div>
                <div className="card">
                  <span>Розмах T на {Number(((solvedProblem?.series_depths[0] ?? 0) * 100).toPrecision(6))} см, К</span>
                  <strong>{f(solution.summary.depth_T_range[0] ?? NaN)}</strong>
                </div>
                <div className="card">
                  <span>T(0), °C</span>
                  <strong>{f(solution.summary.surface_T_min, 1)}…{f(solution.summary.surface_T_max, 1)}</strong>
                </div>
              </div>
              <p className="meta">
                Показники за останню добу. Кроків: {solution.steps}
                {solution.rejected_steps > 0 && ` (відкинуто ${solution.rejected_steps})`} ·
                ітерацій Пікара на крок: {f(solution.mean_iterations, 1)} ·
                час розрахунку: {f(solution.elapsed, 2)} с
              </p>

              <h3>Температура в часі</h3>
              <TimeSeriesChart timesHours={solution.times_hours} series={series} yLabel="T, °C" />

              <h3>Профіль температури</h3>
              <SolutionChart x={solution.x} times={solution.profile_times_hours} u={solution.profiles}
                xLabel="Глибина, м" uLabel="T, °C" timeLabel={profileTimeLabel} vertical height={420} />
            </>
          )}
        </div>

        {runs.length > 0 && (
          <div className="panel">
            <div className="panel-header">
              <h2>Порівняння розрахунків</h2>
              <button type="button" className="secondary" onClick={() => setRuns([])}>Очистити</button>
            </div>
            <table className="compare">
              <thead>
                <tr>
                  <th>Випадок</th><th>R_T, м²·К/Вт</th><th>Розмах T, К</th>
                  <th>T(0), °C</th><th>Кроків</th><th>Ітер./крок</th><th></th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td>{r.label}</td>
                    <td>{f(r.rMin, 3)}…{f(r.rMax, 3)}</td>
                    <td>{f(r.range)} <small>({r.depthCm} см)</small></td>
                    <td>{f(r.t0Min, 1)}…{f(r.t0Max, 1)}</td>
                    <td>{r.steps}</td>
                    <td>{f(r.iterations, 1)}</td>
                    <td>
                      {r.resultFile && (
                        <a className="link" href={resultUrl(r.resultFile)} download
                          title="Завантажити Excel">⬇</a>
                      )}
                      <button type="button" className="link"
                        onClick={() => setRuns(runs.filter((x) => x.id !== r.id))}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="meta">Показники за останню добу кожного розрахунку.</p>
          </div>
        )}
      </section>
    </main>
  );
}

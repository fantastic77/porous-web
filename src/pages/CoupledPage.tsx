import { useEffect, useState } from "react";
import {
  MATERIAL_NAMES, resultUrl, getPresets, solveMulchCoupled,
  type MulchCoupledProblem, type MulchCoupledSolution, type Presets,
} from "../api";
import AdvancedSettings, { soilPresetKey } from "../components/AdvancedSettings";
import MulchForm from "../components/MulchForm";
import RunsChart, { type RunCurve } from "../components/RunsChart";
import SolutionChart from "../components/SolutionChart";
import TimeSeriesChart, { type Series } from "../components/TimeSeriesChart";

/** Польовий сценарій статті (розд. 5): солома 5 см, 10 діб. */
const FIELD_SCENARIO: MulchCoupledProblem = {
  depth: 1,
  n_elements: 60,
  first_element: 0.001,
  h_top: -1.5,
  h_bottom: -0.5,
  material: "straw",
  thickness: 0.05,
  air_temperature_mean: 22,
  air_temperature_amplitude: 10,
  humidity_mean: 0.55,
  humidity_amplitude: 0.25,
  phase_hours: 9,
  alpha: 15,
  aerodynamic_resistance: 150,
  T_top: 18,
  T_gradient: -3,
  T_bottom: 15,
  days: 10,
  scheme: "crank-nicolson",
  output_interval_minutes: 30,
  profile_interval_hours: 1,
  series_depths: [0.05],
  // суглинок (розд. 5 статті)
  soil: {
    theta_r: 0.078, theta_sat: 0.43, a: 3.6, n: 1.56, k_sat: 0.2496,
    b1: 0.243, b2: 0.393, b3: 1.534, rho_c_sk: 2.0,
  },
  mulch_properties: null,
  numerics: { dt_init: 60, dt_min: 0.5, dt_max: 900, tol: 1e-7, max_iter: 30 },
};

/** Кольори для кривих температури на кількох глибинах. */
const DEPTH_COLORS = ["#1f6feb", "#8250df", "#1a7f37", "#0a7c8c", "#bc4c00"];

/** Підсумок розрахунку для таблиці й графіка порівняння. */
interface Run {
  id: number;
  label: string;
  resultFile: string | null;
  bare: boolean;
  depthCm: number;
  E: number;
  E1: number;
  range: number;
  t0Min: number;
  t0Max: number;
  rMin: number;
  rMax: number;
  steps: number;
  elapsed: number;
  timesHours: number[];
  evaporation: number[];
}

/** Число з заданою кількістю знаків; «−0.00» показуємо як «0.00». */
const f = (v: number, digits = 2) =>
  (Number.isFinite(v) ? (Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v).toFixed(digits) : "—");
const cm = (m: number) => Number((m * 100).toPrecision(6));

/** Підпис розрахунку: мульча (* — змінені властивості) і ґрунт, якщо не суглинок. */
function describe(problem: MulchCoupledProblem, presets: Presets | null): string {
  const mulch = problem.material === "none" || problem.thickness === 0
    ? "Без мульчі"
    : `${MATERIAL_NAMES[problem.material]}${problem.mulch_properties ? "*" : ""} ${cm(problem.thickness)} см`;
  const key = soilPresetKey(problem, presets);
  const thermalDefault = problem.soil.b1 === 0.243 && problem.soil.b2 === 0.393
    && problem.soil.b3 === 1.534 && problem.soil.rho_c_sk === 2.0;
  if (key === "loam" && thermalDefault) return mulch;
  const soil = key && presets ? presets.soils[key].name.toLowerCase() : "власний ґрунт";
  return `${mulch} · ${soil}${thermalDefault ? "" : "*"}`;
}

const profileTimeLabel = (t: number) => {
  if (t === 0) return "t = 0";
  const day = Math.ceil(t / 24 - 1e-9);
  const hour = t - 24 * (day - 1);
  return `t = ${Number(t.toFixed(2))} год (доба ${day}, ${Number(hour.toFixed(2))} год)`;
};

/** Зниження випаровування відносно відкритого ґрунту, %. */
const reduction = (value: number, bare: number | undefined) =>
  bare === undefined || bare <= 0 ? NaN : 100 * (1 - value / bare);

export default function CoupledPage() {
  const [problem, setProblem] = useState<MulchCoupledProblem>(FIELD_SCENARIO);
  const [solution, setSolution] = useState<MulchCoupledSolution | null>(null);
  const [solved, setSolved] = useState<MulchCoupledProblem | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [profileField, setProfileField] = useState<"T" | "theta">("theta");
  const [presets, setPresets] = useState<Presets | null>(null);

  // Табличні властивості ґрунтів і матеріалів — з сервера
  useEffect(() => {
    getPresets().then(setPresets).catch(() => setPresets(null));
  }, []);

  // Зі зміною матеріалу власні властивості мульчі скидаються до табличних
  const changeProblem = (next: MulchCoupledProblem) => {
    setProblem(next.material !== problem.material ? { ...next, mulch_properties: null } : next);
  };

  // Лічильник секунд під час розрахунку
  useEffect(() => {
    if (!loading) return;
    setSeconds(0);
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 500);
    return () => clearInterval(timer);
  }, [loading]);

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await solveMulchCoupled(problem);
      setSolution(result);
      setSolved(problem);
      const s = result.summary;
      setRuns((previous) => [...previous, {
        id: Date.now(),
        resultFile: result.result_file,
        label: describe(problem, presets),
        bare: problem.material === "none" || problem.thickness === 0,
        depthCm: cm(problem.series_depths[0] ?? 0),
        E: s.evaporation_total,
        E1: s.evaporation_first_day,
        range: s.depth_T_range[0] ?? NaN,
        t0Min: s.surface_T_min,
        t0Max: s.surface_T_max,
        rMin: s.thermal_resistance_min,
        rMax: s.thermal_resistance_max,
        steps: result.steps,
        elapsed: result.elapsed,
        timesHours: result.times_hours,
        evaporation: result.evaporation,
      }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const hasMulch = solved !== null && solved.material !== "none" && solved.thickness > 0;
  const bareRun = runs.find((r) => r.bare);

  const temperature: Series[] = solution ? [
    { name: "T_a (повітря)", values: solution.air_temperature, color: "#9aa5b1", dashed: true },
    ...(hasMulch ? [{ name: "T_m (поверхня мульчі)", values: solution.mulch_surface_temperature,
      color: "#d4a72c" }] : []),
    { name: "T(0) (поверхня ґрунту)", values: solution.surface_temperature, color: "#cf222e", width: 2 },
    ...solution.series.map((s, j) => ({
      name: `T на ${cm(s.depth)} см`, values: s.T, color: DEPTH_COLORS[j % DEPTH_COLORS.length], width: 2,
    })),
  ] : [];

  const curves: RunCurve[] = runs.map((r) => ({
    id: r.id, name: r.label, timesHours: r.timesHours, values: r.evaporation,
  }));

  return (
    <main>
      <aside className="panel">
        <MulchForm problem={problem} onChange={changeProblem} onSubmit={run} loading={loading}
          loadingText={`Розрахунок… ${seconds} с`}>
          <AdvancedSettings problem={problem} onChange={setProblem} presets={presets} />
        </MulchForm>
        <button type="button" className="secondary" onClick={() => setProblem(FIELD_SCENARIO)}>
          Польовий сценарій статті
        </button>
        <p className="hint" style={{ marginTop: 10 }}>
          Під мульчею 10 діб рахуються за кілька секунд. Для відкритого ґрунту поверхня швидко
          пересихає, крок за часом зменшується, і розрахунок триває до півхвилини.
        </p>
      </aside>

      <section className="results-column">
        <div className="panel results">
          <div className="panel-header">
            <h2>Результати{solved && `: ${describe(solved, presets)}`}</h2>
            {solution?.result_file && (
              <a className="button-link" href={resultUrl(solution.result_file)} download>
                Завантажити Excel
              </a>
            )}
          </div>
          {error && <pre className="error">{error}</pre>}
          {!solution && !error && (
            <p className="placeholder">Задайте параметри й натисніть «Розрахувати».</p>
          )}
          {solution && solved && (
            <>
              <div className="cards">
                <div className="card">
                  <span>Випаровування за {solved.days} діб, мм</span>
                  <strong>{f(solution.summary.evaporation_total)}</strong>
                </div>
                <div className="card">
                  <span>За першу добу, мм</span>
                  <strong>{f(solution.summary.evaporation_first_day)}</strong>
                </div>
                <div className="card">
                  <span>Розмах T на {cm(solved.series_depths[0] ?? 0)} см, К</span>
                  <strong>{f(solution.summary.depth_T_range[0] ?? NaN)}</strong>
                </div>
                <div className="card">
                  <span>T(0), °C (остання доба)</span>
                  <strong>{f(solution.summary.surface_T_min, 1)}…{f(solution.summary.surface_T_max, 1)}</strong>
                </div>
                <div className="card">
                  <span>R_T, м²·К/Вт (остання доба)</span>
                  <strong>{f(solution.summary.thermal_resistance_min, 3)}…{f(solution.summary.thermal_resistance_max, 3)}</strong>
                </div>
                <div className="card">
                  <span>Стік через дно, мм</span>
                  <strong>{f(solution.summary.drainage_total)}</strong>
                </div>
              </div>
              <p className="meta">
                Кроків: {solution.steps}
                {solution.rejected_steps > 0 && ` (відкинуто ${solution.rejected_steps})`} ·
                ітерацій Пікара на крок: {f(solution.mean_iterations, 1)} ·
                похибка балансу маси: {solution.summary.mass_balance_error.toExponential(1)} ·
                час розрахунку: {f(solution.elapsed, 1)} с
              </p>

              <h3>Температура в часі</h3>
              <TimeSeriesChart timesHours={solution.times_hours} series={temperature} yLabel="T, °C" />

              <h3>Випаровування</h3>
              <div className="two-charts">
                <TimeSeriesChart timesHours={solution.times_hours} yLabel="E, мм" height={260}
                  series={[{ name: "Сумарне випаровування", values: solution.evaporation,
                    color: "#1a7f37", width: 2 }]} />
                <TimeSeriesChart timesHours={solution.times_hours} yLabel="мм/добу" height={260}
                  series={[{ name: "Інтенсивність випаровування", values: solution.evaporation_rate,
                    color: "#0a7c8c", width: 1.5 }]} />
              </div>

              <div className="section-header">
                <h3>Профіль</h3>
                <select value={profileField}
                  onChange={(e) => setProfileField(e.target.value as "T" | "theta")}>
                  <option value="theta">вологість θ</option>
                  <option value="T">температура T</option>
                </select>
              </div>
              <SolutionChart key={profileField} x={solution.x} times={solution.profile_times_hours}
                u={profileField === "T" ? solution.profiles : solution.theta_profiles}
                xLabel="Глибина, м" uLabel={profileField === "T" ? "T, °C" : "θ, м³/м³"}
                timeLabel={profileTimeLabel} vertical height={420} />
            </>
          )}
        </div>

        {runs.length > 0 && (
          <div className="panel">
            <div className="panel-header">
              <h2>Порівняння розрахунків</h2>
              <button type="button" className="secondary" onClick={() => setRuns([])}>Очистити</button>
            </div>
            <div className="table-scroll">
            <table className="compare">
              <thead>
                <tr>
                  <th>Випадок</th><th>E, мм</th><th>↓ 1 доба, %</th><th>↓ за період, %</th>
                  <th>Розмах T, К*</th><th>T(0), °C</th><th>R_T, м²·К/Вт</th><th>Кроків</th><th></th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td>{r.label}</td>
                    <td>{f(r.E)}</td>
                    <td>{r.bare ? "—" : f(reduction(r.E1, bareRun?.E1), 1)}</td>
                    <td>{r.bare ? "—" : f(reduction(r.E, bareRun?.E), 1)}</td>
                    <td title={`на глибині ${r.depthCm} см`}>{f(r.range)}</td>
                    <td>{f(r.t0Min, 1)}…{f(r.t0Max, 1)}</td>
                    <td>{f(r.rMin, 3)}…{f(r.rMax, 3)}</td>
                    <td>{r.steps}</td>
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
            </div>
            <p className="meta">
              Зниження випаровування — відносно розрахунку «Без мульчі» в цій таблиці
              {bareRun ? "" : " (додайте його, щоб побачити відсотки)"}.
              Розмах T (* — на першій із глибин графіка), T(0) і R_T — за останню добу.
            </p>
            <h3>Сумарне випаровування</h3>
            <RunsChart runs={curves} yLabel="E, мм" />
          </div>
        )}
      </section>
    </main>
  );
}

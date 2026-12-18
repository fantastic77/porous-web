import type { MulchCoupledProblem, MulchProperties, Presets } from "../api";
import NumberField from "./NumberField";

interface AdvancedSettingsProps {
  problem: MulchCoupledProblem;
  onChange: (problem: MulchCoupledProblem) => void;
  presets: Presets | null;
}

const scale = (v: number, factor: number) => Number((v * factor).toPrecision(10));

/** Чи збігаються значення об'єкта з табличними (за спільними ключами). */
function matches(values: object, preset: object): boolean {
  return Object.entries(preset).every(([k, v]) =>
    k === "name" || typeof v !== "number"
      || Math.abs((values as Record<string, number>)[k] - v) < 1e-9 * Math.max(1, Math.abs(v)));
}

/** Назва табличного ґрунту, якщо властивості з ним збігаються. */
export function soilPresetKey(problem: MulchCoupledProblem, presets: Presets | null) {
  if (!presets) return "";
  return Object.keys(presets.soils).find((k) => matches(problem.soil, presets.soils[k])) ?? "";
}

/** Розгортальні розділи з додатковими параметрами зв'язаної задачі. */
export default function AdvancedSettings({ problem, onChange, presets }: AdvancedSettingsProps) {
  const soil = problem.soil;
  const setSoil = (key: keyof typeof soil) => (value: number) =>
    onChange({ ...problem, soil: { ...soil, [key]: value } });

  const hasMulch = problem.material !== "none" && problem.thickness > 0;
  const table = presets && problem.material !== "none" ? presets.mulches[problem.material] : null;
  const mulch: MulchProperties | null = problem.mulch_properties ?? table;
  const setMulch = (key: keyof MulchProperties) => (value: number | null) => {
    if (!mulch) return;
    onChange({ ...problem, mulch_properties: { ...mulch, [key]: value } });
  };

  const numerics = problem.numerics;
  const setNum = (key: keyof typeof numerics) => (value: number) =>
    onChange({ ...problem, numerics: { ...numerics, [key]: value } });

  const hydraulicKey = soilPresetKey(problem, presets);
  const thermalKey = presets
    ? Object.keys(presets.thermal).find((k) => matches(soil, presets.thermal[k])) ?? "" : "";

  return (
    <>
      <details className="advanced">
        <summary>Властивості ґрунту</summary>
        <div className="row">
          <label className="field">
            <span className="field-label">Гідравлічні (Carsel, Parrish)</span>
            <select value={hydraulicKey} onChange={(e) => {
              const p = presets?.soils[e.target.value];
              if (p) onChange({ ...problem, soil: { ...soil, theta_r: p.theta_r,
                theta_sat: p.theta_sat, a: p.a, n: p.n, k_sat: p.k_sat } });
            }}>
              <option value="" disabled>власні значення</option>
              {presets && Object.entries(presets.soils).map(([k, p]) => (
                <option key={k} value={k}>{p.name}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="row">
          <NumberField label="θ_r" value={soil.theta_r} min={0} max={1} onChange={setSoil("theta_r")} />
          <NumberField label="θ_sat" value={soil.theta_sat} min={0} max={1} onChange={setSoil("theta_sat")} />
          <NumberField label="K_sat, м/добу" value={soil.k_sat} min={0} onChange={setSoil("k_sat")} />
        </div>
        <div className="row">
          <NumberField label="a, 1/м" value={soil.a} min={0} onChange={setSoil("a")} />
          <NumberField label="N" value={soil.n} min={1} onChange={setSoil("n")} />
          <span />
        </div>

        <label className="field">
          <span className="field-label">Теплопровідність λ_s = b₁ + b₂θ + b₃√θ (Chung, Horton)</span>
          <select value={thermalKey} onChange={(e) => {
            const p = presets?.thermal[e.target.value];
            if (p) onChange({ ...problem, soil: { ...soil, b1: p.b1, b2: p.b2, b3: p.b3 } });
          }}>
            <option value="" disabled>власні значення</option>
            {presets && Object.entries(presets.thermal).map(([k, p]) => (
              <option key={k} value={k}>{p.name}</option>
            ))}
          </select>
        </label>
        <div className="row">
          <NumberField label="b₁, Вт/(м·К)" value={soil.b1} onChange={setSoil("b1")} />
          <NumberField label="b₂" value={soil.b2} onChange={setSoil("b2")} />
          <NumberField label="b₃" value={soil.b3} onChange={setSoil("b3")} />
        </div>
        <NumberField label="ρ_sk c_sk, МДж/(м³·К)" value={soil.rho_c_sk} min={0}
          onChange={setSoil("rho_c_sk")} />
      </details>

      <details className="advanced">
        <summary>
          Властивості мульчі{problem.mulch_properties && <span className="badge">змінено</span>}
        </summary>
        {!hasMulch || !mulch ? (
          <p className="hint">Виберіть матеріал і товщину шару, щоб змінити його властивості.</p>
        ) : (
          <>
            <div className="row">
              <NumberField label="Пористість σ_m" value={mulch.porosity} min={0} max={1}
                onChange={setMulch("porosity")} />
              <NumberField label="Звивистість τ_m" value={mulch.tortuosity} min={0} max={1}
                onChange={setMulch("tortuosity")} />
            </div>
            <div className="row">
              <NumberField label="λ_d, Вт/(м·К)" value={mulch.lambda_dry} min={0}
                onChange={setMulch("lambda_dry")} />
              <NumberField label="λ_w, Вт/(м·К)" value={mulch.lambda_wet} min={0}
                onChange={setMulch("lambda_wet")} />
            </div>
            <div className="row">
              <NumberField label="Розмір пор d_p, мм" value={scale(mulch.pore_size, 1000)} min={0}
                onChange={(v) => setMulch("pore_size")(v / 1000)} />
              <NumberField label="Випромінювальна здатність ε" value={mulch.emissivity} min={0} max={1}
                onChange={setMulch("emissivity")} />
            </div>
            <div className="row">
              <NumberField label="A" value={mulch.sorption_a} min={0} onChange={setMulch("sorption_a")} />
              <NumberField label="B" value={mulch.sorption_b} min={0} onChange={setMulch("sorption_b")} />
              <NumberField label="X_max, кг/кг" value={mulch.x_max} min={0} onChange={setMulch("x_max")} />
            </div>
            <p className="hint">Ізотерма сорбції X = A·[φ/(1 − φ)]^B, обмежена X_max.</p>
            <label className="checkbox">
              <input type="checkbox" checked={mulch.constant_conductivity !== null}
                onChange={(e) => setMulch("constant_conductivity")(e.target.checked ? 0.08 : null)} />
              Стала теплопровідність λ_m (без залежності від T і φ)
            </label>
            {mulch.constant_conductivity !== null && (
              <NumberField label="λ_m, Вт/(м·К)" value={mulch.constant_conductivity} min={0}
                onChange={setMulch("constant_conductivity")} />
            )}
            {problem.mulch_properties && (
              <button type="button" className="secondary"
                onClick={() => onChange({ ...problem, mulch_properties: null })}>
                Повернути табличні значення
              </button>
            )}
          </>
        )}
      </details>

      <details className="advanced">
        <summary>Чисельний метод і вивід</summary>
        <div className="row">
          <NumberField label="Δt₀, с" value={numerics.dt_init} min={0} onChange={setNum("dt_init")} />
          <NumberField label="Δt_min, с" value={numerics.dt_min} min={0} onChange={setNum("dt_min")} />
          <NumberField label="Δt_max, с" value={numerics.dt_max} min={0} onChange={setNum("dt_max")} />
        </div>
        <div className="row">
          <NumberField label="Точність ε" value={numerics.tol} min={0} onChange={setNum("tol")} />
          <NumberField label="k_max" value={numerics.max_iter} step={1} min={3}
            onChange={setNum("max_iter")} />
        </div>
        <div className="row">
          <NumberField label="Інтервал графіків, хв" value={problem.output_interval_minutes} min={5}
            onChange={(v) => onChange({ ...problem, output_interval_minutes: v })} />
          <NumberField label="Інтервал профілів, год" value={problem.profile_interval_hours} min={0.25}
            onChange={(v) => onChange({ ...problem, profile_interval_hours: v })} />
        </div>
        <p className="hint">
          Крок адаптивний: ×1.3 при ≤ 4 ітераціях, ×0.7 при &gt; 10, ×0.5 при незбіжності.
        </p>
      </details>
    </>
  );
}

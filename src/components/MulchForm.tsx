import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { MATERIAL_NAMES, type MulchHeatProblem, type MulchMaterial, type Scheme } from "../api";
import NumberField from "./NumberField";

interface MulchFormProps<P extends MulchHeatProblem> {
  problem: P;
  onChange: (problem: P) => void;
  onSubmit: () => void;
  loading: boolean;
  loadingText?: string;     // напис на кнопці під час розрахунку
  children?: ReactNode;     // додаткові розділи форми (перед кнопкою)
}

/** Поле для списку глибин у сантиметрах: «5, 10, 20». */
function DepthsField({ depths, onChange }: { depths: number[]; onChange: (d: number[]) => void }) {
  const format = (d: number[]) => d.map((v) => scale(v, 100)).join(", ");
  const read = (value: string) => value.split(/[,;\s]+/).filter(Boolean).map(Number);
  const [text, setText] = useState(format(depths));

  // Оновлюємо текст, лише якщо глибини змінено ззовні (напр., скинуто до сценарію)
  useEffect(() => {
    const current = read(text).map((v) => v / 100);
    const same = current.length === depths.length
      && current.every((v, i) => Math.abs(v - depths[i]) < 1e-12);
    if (!same) setText(format(depths));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depths]);

  const parse = (value: string) => {
    setText(value);
    const parts = read(value);
    if (parts.length > 0 && parts.length <= 5 && parts.every((v) => Number.isFinite(v) && v >= 0)) {
      onChange(parts.map((v) => v / 100));
    }
  };

  return (
    <label className="field" title="До 5 глибин через кому">
      <span className="field-label">Глибини для графіка, см</span>
      <input type="text" value={text} onChange={(e) => parse(e.target.value)} />
    </label>
  );
}

/** Множення без «хвостів» на кшталт 7.000000000000001 (для переведення м → см, мм). */
const scale = (v: number, factor: number) => Number((v * factor).toPrecision(10));

/** Форма задачі «ґрунт під мульчею». У формі — см і мм, в API — метри.
 *
 * Якщо в задачі є поля h_bottom і aerodynamic_resistance (зв'язана модель),
 * форма показує і їх.
 */
export default function MulchForm<P extends MulchHeatProblem>({
  problem, onChange, onSubmit, loading, loadingText = "Розрахунок…", children,
}: MulchFormProps<P>) {
  const set = <K extends keyof P>(key: K) =>
    (value: P[K]) => onChange({ ...problem, [key]: value });
  // Поля, що є лише в зв'язаній задачі
  const coupled = "h_bottom" in problem && "aerodynamic_resistance" in problem;
  const extra = problem as P & { h_bottom?: number; aerodynamic_resistance?: number };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  const noMulch = problem.material === "none";

  return (
    <form className="problem-form" onSubmit={handleSubmit}>
      <section>
        <h3>Мульча</h3>
        <div className="row">
          <label className="field">
            <span className="field-label">Матеріал</span>
            <select value={problem.material}
              onChange={(e) => set("material")(e.target.value as MulchMaterial)}>
              {Object.entries(MATERIAL_NAMES).map(([value, name]) => (
                <option key={value} value={value}>{name}</option>
              ))}
            </select>
          </label>
          <NumberField label="Товщина шару, см" value={scale(problem.thickness, 100)} min={0} max={50}
            onChange={(v) => set("thickness")(v / 100)} />
        </div>
        {noMulch && <p className="hint">Відкритий ґрунт: R_T = 1/α.</p>}
      </section>

      <section>
        <h3>Атмосфера</h3>
        <div className="row">
          <NumberField label="T_a середня, °C" value={problem.air_temperature_mean}
            onChange={set("air_temperature_mean")} />
          <NumberField label="Амплітуда T_a, К" value={problem.air_temperature_amplitude} min={0}
            onChange={set("air_temperature_amplitude")} />
        </div>
        <div className="row">
          <NumberField label="φ_a середня" value={problem.humidity_mean} min={0} max={1}
            onChange={set("humidity_mean")} />
          <NumberField label="Амплітуда φ_a" value={problem.humidity_amplitude} min={0} max={1}
            onChange={set("humidity_amplitude")} />
        </div>
        <div className="row">
          <NumberField label="Зсув фази, год" value={problem.phase_hours} min={0} max={24}
            onChange={set("phase_hours")} />
          <NumberField label="α, Вт/(м²·К)" value={problem.alpha} min={0} onChange={set("alpha")} />
          {coupled && (
            <NumberField label="r_a, с/м" value={extra.aerodynamic_resistance ?? 150} min={0}
              onChange={(v) => onChange({ ...problem, aerodynamic_resistance: v })} />
          )}
        </div>
        <p className="hint">T_a = T̄ + A·sin(2π(t − t₀)/24 год), φ_a = φ̄ − A_φ·sin(…)</p>
      </section>

      <section>
        <h3>{coupled ? "Ґрунт і сітка" : "Ґрунт (суглинок) і сітка"}</h3>
        <div className="row">
          <NumberField label="Глибина L_s, м" value={problem.depth} min={0} onChange={set("depth")} />
          <NumberField label={coupled ? "h(0) на старті, м" : "Напір h на поверхні, м"}
            value={problem.h_top} max={0} onChange={set("h_top")} />
          {coupled && (
            <NumberField label="h_b внизу, м" value={extra.h_bottom ?? -0.5} max={0}
              onChange={(v) => onChange({ ...problem, h_bottom: v })} />
          )}
        </div>
        <div className="row">
          <NumberField label="Кількість елементів" value={problem.n_elements} step={1} min={5}
            onChange={set("n_elements")} />
          <NumberField label="Перший елемент, мм" value={scale(problem.first_element, 1000)} min={0}
            onChange={(v) => set("first_element")(v / 1000)} />
        </div>
        <p className="hint">
          {coupled
            ? "Початковий напір h(x, 0) = h(0) + x; вологість змінюється в часі (рівняння Річардса)."
            : "Вологість θ(x) = θ(h_top + x) за ван Генухтеном, не змінюється в часі."}
        </p>
      </section>

      <section>
        <h3>Початкова і нижня умови</h3>
        <div className="row">
          <NumberField label="T(0) на старті, °C" value={problem.T_top} onChange={set("T_top")} />
          <NumberField label="Градієнт, °C/м" value={problem.T_gradient} onChange={set("T_gradient")} />
          <NumberField label="T_b, °C" value={problem.T_bottom} onChange={set("T_bottom")} />
        </div>
      </section>

      <section>
        <h3>Розрахунок</h3>
        <div className="row">
          <NumberField label="Тривалість, діб" value={problem.days} min={0} max={coupled ? 15 : 30}
            onChange={set("days")} />
          <DepthsField depths={problem.series_depths} onChange={(d) => set("series_depths")(d)} />
        </div>
        <label className="field">
          <span className="field-label">Схема за часом</span>
          <select value={problem.scheme} onChange={(e) => set("scheme")(e.target.value as Scheme)}>
            <option value="crank-nicolson">Кранка–Ніколсон (порядок 2)</option>
            <option value="implicit">Неявна схема Ейлера (порядок 1)</option>
          </select>
        </label>
      </section>

      {children}

      <button type="submit" disabled={loading}>
        {loading ? loadingText : "Розрахувати"}
      </button>
    </form>
  );
}

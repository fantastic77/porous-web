import type { FormEvent } from "react";
import type { HeatProblem, Scheme } from "../api";
import BoundaryInput from "./BoundaryInput";
import NumberField from "./NumberField";

interface ProblemFormProps {
  problem: HeatProblem;
  onChange: (problem: HeatProblem) => void;
  onSubmit: () => void;
  loading: boolean;
}

/** Форма постановки задачі. */
export default function ProblemForm({ problem, onChange, onSubmit, loading }: ProblemFormProps) {
  // Змінює одне поле задачі, решту лишає без змін
  const set = <K extends keyof HeatProblem>(key: K) =>
    (value: HeatProblem[K]) => onChange({ ...problem, [key]: value });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();          // не перезавантажувати сторінку
    onSubmit();
  };

  return (
    <form className="problem-form" onSubmit={handleSubmit}>
      <section>
        <h3>Область і сітка</h3>
        <div className="row">
          <NumberField label="Довжина L" value={problem.length} min={0} onChange={set("length")} />
          <NumberField label="Кількість елементів" value={problem.n_elements} step={1} min={1}
            onChange={set("n_elements")} />
        </div>
        <label className="field">
          <span className="field-label">Скінченні елементи</span>
          <select value={problem.order}
            onChange={(e) => set("order")(Number(e.target.value) as 1 | 2)}>
            <option value={2}>Квадратичні (P2)</option>
            <option value={1}>Лінійні (P1)</option>
          </select>
        </label>
      </section>

      <section>
        <h3>Рівняння c ∂u/∂t = ∂/∂x(λ ∂u/∂x) + f</h3>
        <div className="row">
          <NumberField label="c" value={problem.capacity} min={0} onChange={set("capacity")} />
          <NumberField label="λ" value={problem.conductivity} min={0} onChange={set("conductivity")} />
          <NumberField label="f" value={problem.source} onChange={set("source")} />
        </div>
      </section>

      <section>
        <h3>Граничні та початкова умови</h3>
        <BoundaryInput title="Ліва границя, x = 0" value={problem.left} onChange={set("left")} />
        <BoundaryInput title="Права границя, x = L" value={problem.right} onChange={set("right")} />
        <NumberField label="Початкове значення u(x, 0)" value={problem.initial}
          onChange={set("initial")} />
      </section>

      <section>
        <h3>Час</h3>
        <div className="row">
          <NumberField label="Кінцевий час T" value={problem.t_end} min={0} onChange={set("t_end")} />
          <NumberField label="Кількість кроків" value={problem.n_steps} step={1} min={1}
            onChange={set("n_steps")} />
        </div>
        <label className="field">
          <span className="field-label">Схема за часом</span>
          <select value={problem.scheme} onChange={(e) => set("scheme")(e.target.value as Scheme)}>
            <option value="crank-nicolson">Кранка–Ніколсон (порядок 2)</option>
            <option value="implicit">Неявна схема Ейлера (порядок 1)</option>
          </select>
        </label>
      </section>

      <button type="submit" disabled={loading}>
        {loading ? "Розрахунок…" : "Розрахувати"}
      </button>
    </form>
  );
}

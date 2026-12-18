import type { BoundaryCondition } from "../api";
import NumberField from "./NumberField";

interface BoundaryInputProps {
  title: string;
  value: BoundaryCondition;
  onChange: (value: BoundaryCondition) => void;
}

/** Значення за замовчуванням для кожного типу умови. */
const DEFAULTS: Record<BoundaryCondition["type"], BoundaryCondition> = {
  dirichlet: { type: "dirichlet", value: 0 },
  neumann: { type: "neumann", flux: 0 },
  robin: { type: "robin", alpha: 1, u_ext: 0 },
};

/** Вибір типу граничної умови та її параметрів. */
export default function BoundaryInput({ title, value, onChange }: BoundaryInputProps) {
  return (
    <fieldset className="boundary">
      <legend>{title}</legend>
      <label className="field">
        <span className="field-label">Тип умови</span>
        <select
          value={value.type}
          onChange={(e) => onChange(DEFAULTS[e.target.value as BoundaryCondition["type"]])}
        >
          <option value="dirichlet">Діріхле: u = g</option>
          <option value="neumann">Неймана: λ ∂u/∂n = q</option>
          <option value="robin">Робена: λ ∂u/∂n = α(u_ext − u)</option>
        </select>
      </label>

      {value.type === "dirichlet" && (
        <NumberField label="g" value={value.value}
          onChange={(v) => onChange({ ...value, value: v })} />
      )}
      {value.type === "neumann" && (
        <NumberField label="q (потік в область)" value={value.flux}
          onChange={(v) => onChange({ ...value, flux: v })} />
      )}
      {value.type === "robin" && (
        <div className="row">
          <NumberField label="α" value={value.alpha} min={0}
            onChange={(v) => onChange({ ...value, alpha: v })} />
          <NumberField label="u_ext" value={value.u_ext}
            onChange={(v) => onChange({ ...value, u_ext: v })} />
        </div>
      )}
    </fieldset>
  );
}

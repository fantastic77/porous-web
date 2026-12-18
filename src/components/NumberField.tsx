interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number | "any";
  min?: number;
  max?: number;
  hint?: string;
}

/** Поле для введення числа з підписом. Порожнє поле дає NaN. */
export default function NumberField({
  label, value, onChange, step = "any", min, max, hint,
}: NumberFieldProps) {
  return (
    <label className="field" title={hint}>
      <span className="field-label">{label}</span>
      <input
        type="number"
        value={Number.isNaN(value) ? "" : value}
        step={step}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </label>
  );
}

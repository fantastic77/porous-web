// Типи даних і виклики API. Типи повторюють Pydantic-схеми
// з porous_core/api/schemas.py (див. також http://127.0.0.1:8000/api/docs).

export type BoundaryCondition =
  | { type: "dirichlet"; value: number }
  | { type: "neumann"; flux: number }
  | { type: "robin"; alpha: number; u_ext: number };

export type Scheme = "crank-nicolson" | "implicit";

export interface HeatProblem {
  length: number;
  n_elements: number;
  order: 1 | 2;
  capacity: number;
  conductivity: number;
  source: number;
  left: BoundaryCondition;
  right: BoundaryCondition;
  initial: number;
  t_end: number;
  n_steps: number;
  scheme: Scheme;
  n_output: number;
}

export interface HeatSolution {
  x: number[];
  times: number[];
  u: number[][];
  elapsed: number;
}

/** Перетворює відповідь сервера з помилкою на зрозумілий текст. */
function errorMessage(status: number, body: unknown): string {
  const detail = (body as { detail?: unknown })?.detail;
  if (typeof detail === "string") return detail;
  // Помилки валідації FastAPI: список {loc, msg}
  if (Array.isArray(detail)) {
    return detail
      .map((d: { loc?: (string | number)[]; msg?: string }) => {
        const field = (d.loc ?? []).filter((p) => p !== "body").join(" → ");
        const msg = String(d.msg).replace(/^Value error, /, "");
        return field ? `${field}: ${msg}` : msg;
      })
      .join("\n");
  }
  return `Помилка сервера (${status})`;
}

/** Надсилає POST-запит із JSON і повертає відповідь сервера. */
async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Немає зв'язку з сервером. Чи запущено uvicorn?");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(errorMessage(response.status, data));
  return data as T;
}

export function solveHeat(problem: HeatProblem): Promise<HeatSolution> {
  return postJson<HeatSolution>("/api/heat/transient", problem);
}

// --- Теплоперенесення в ґрунті під мульчею --------------------------------

export type MulchMaterial = "none" | "straw" | "bark" | "wood_chips" | "gravel";

export const MATERIAL_NAMES: Record<MulchMaterial, string> = {
  none: "Без мульчі",
  straw: "Солома",
  bark: "Кора",
  wood_chips: "Тріска",
  gravel: "Гравій",
};

/** Усі довжини — у метрах, як в API. */
export interface MulchHeatProblem {
  depth: number;
  n_elements: number;
  first_element: number;
  h_top: number;
  material: MulchMaterial;
  thickness: number;
  air_temperature_mean: number;
  air_temperature_amplitude: number;
  humidity_mean: number;
  humidity_amplitude: number;
  phase_hours: number;
  alpha: number;
  T_top: number;
  T_gradient: number;
  T_bottom: number;
  days: number;
  scheme: Scheme;
  output_interval_minutes: number;
  profile_interval_hours: number;
  series_depths: number[];
}

export interface MulchHeatSolution {
  x: number[];
  profile_times_hours: number[];
  profiles: number[][];
  times_hours: number[];
  air_temperature: number[];
  surface_temperature: number[];
  mulch_surface_temperature: number[];
  thermal_resistance: number[];
  series: { depth: number; T: number[] }[];
  summary: {
    thermal_resistance_min: number;
    thermal_resistance_max: number;
    surface_T_min: number;
    surface_T_max: number;
    depth_T_range: number[];
  };
  steps: number;
  rejected_steps: number;
  mean_iterations: number;
  elapsed: number;
}

export function solveMulchHeat(problem: MulchHeatProblem): Promise<MulchHeatSolution> {
  return postJson<MulchHeatSolution>("/api/mulch/heat", problem);
}

// --- Зв'язане тепло- і вологоперенесення під мульчею ----------------------

export interface MulchCoupledProblem extends MulchHeatProblem {
  h_bottom: number;
  aerodynamic_resistance: number;
}

export interface MulchCoupledSolution extends MulchHeatSolution {
  theta_profiles: number[][];
  evaporation: number[];
  evaporation_rate: number[];
  hydraulic_resistance: number[];
  summary: MulchHeatSolution["summary"] & {
    evaporation_total: number;
    evaporation_first_day: number;
    drainage_total: number;
    mass_balance_error: number;
  };
}

export function solveMulchCoupled(problem: MulchCoupledProblem): Promise<MulchCoupledSolution> {
  return postJson<MulchCoupledSolution>("/api/mulch/coupled", problem);
}

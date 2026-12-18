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

export async function solveHeat(problem: HeatProblem): Promise<HeatSolution> {
  let response: Response;
  try {
    response = await fetch("/api/heat/transient", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(problem),
    });
  } catch {
    throw new Error("Немає зв'язку з сервером. Чи запущено uvicorn?");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(errorMessage(response.status, body));
  return body as HeatSolution;
}

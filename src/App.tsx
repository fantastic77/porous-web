import { useState } from "react";
import { solveHeat, type HeatProblem, type HeatSolution } from "./api";
import ProblemForm from "./components/ProblemForm";
import SolutionChart from "./components/SolutionChart";

/** Приклад задачі, який відкривається одразу. */
const EXAMPLE: HeatProblem = {
  length: 1,
  n_elements: 20,
  order: 2,
  capacity: 1,
  conductivity: 1,
  source: 0,
  left: { type: "robin", alpha: 5, u_ext: 25 },
  right: { type: "dirichlet", value: 10 },
  initial: 10,
  t_end: 0.5,
  n_steps: 500,
  scheme: "crank-nicolson",
  n_output: 50,
};

export default function App() {
  const [problem, setProblem] = useState<HeatProblem>(EXAMPLE);
  const [solution, setSolution] = useState<HeatSolution | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      setSolution(await solveHeat(problem));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <header>
        <h1>Моделювання процесів у пористих середовищах</h1>
        <p className="subtitle">Одновимірна задача теплоперенесення · метод скінченних елементів</p>
      </header>

      <main>
        <aside className="panel">
          <ProblemForm problem={problem} onChange={setProblem} onSubmit={run} loading={loading} />
        </aside>

        <section className="panel results">
          <h2>Результати</h2>
          {error && <pre className="error">{error}</pre>}
          {!solution && !error && (
            <p className="placeholder">Задайте параметри й натисніть «Розрахувати».</p>
          )}
          {solution && (
            <>
              <SolutionChart solution={solution} />
              <p className="meta">
                Вузлів: {solution.x.length} · Час розрахунку: {solution.elapsed.toFixed(3)} с
              </p>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

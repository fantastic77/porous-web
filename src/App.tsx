import { useState } from "react";
import CoupledPage from "./pages/CoupledPage";
import HeatPage from "./pages/HeatPage";
import MulchPage from "./pages/MulchPage";

const TABS = {
  coupled: {
    title: "Ґрунт під мульчею",
    subtitle: "Зв'язане тепло- і вологоперенесення з балансовими граничними умовами",
  },
  temperature: {
    title: "Температура",
    subtitle: "Лише теплоперенесення під мульчею; вологість ґрунту задана",
  },
  heat: { title: "Тестова задача", subtitle: "Лінійне рівняння c ∂u/∂t = ∂/∂x(λ ∂u/∂x) + f" },
} as const;

type Tab = keyof typeof TABS;

export default function App() {
  const [tab, setTab] = useState<Tab>("coupled");

  return (
    <div className="app">
      <header>
        <h1>Моделювання процесів у пористих середовищах</h1>
        <nav className="tabs">
          {(Object.keys(TABS) as Tab[]).map((key) => (
            <button key={key} type="button" className={key === tab ? "tab active" : "tab"}
              onClick={() => setTab(key)}>
              {TABS[key].title}
            </button>
          ))}
        </nav>
        <p className="subtitle">{TABS[tab].subtitle} · метод скінченних елементів</p>
      </header>

      {/* Усі сторінки лишаються змонтованими, тож результати не зникають при перемиканні */}
      <div hidden={tab !== "coupled"}><CoupledPage /></div>
      <div hidden={tab !== "temperature"}><MulchPage /></div>
      <div hidden={tab !== "heat"}><HeatPage /></div>
    </div>
  );
}

import { useState } from "react";
import HeatPage from "./pages/HeatPage";
import MulchPage from "./pages/MulchPage";

const TABS = {
  mulch: { title: "Ґрунт під мульчею", subtitle: "Теплоперенесення з балансовою граничною умовою" },
  heat: { title: "Тестова задача", subtitle: "Лінійне рівняння c ∂u/∂t = ∂/∂x(λ ∂u/∂x) + f" },
} as const;

type Tab = keyof typeof TABS;

export default function App() {
  const [tab, setTab] = useState<Tab>("mulch");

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

      {/* Обидві сторінки лишаються змонтованими, тож результати не зникають при перемиканні */}
      <div hidden={tab !== "mulch"}><MulchPage /></div>
      <div hidden={tab !== "heat"}><HeatPage /></div>
    </div>
  );
}

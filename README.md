# porous-web

Інтерфейс користувача (React + TypeScript + Vite) для розв'язувача `porous-core`.
Сам нічого не обчислює: надсилає задачу на API і показує результат.

## Перший запуск

Потрібен Node.js 20.19+ або 22.12+ (перевірка: `node --version`).

```
npm install
```

## Робота

Потрібні два термінали.

1. API (у папці `porous-core`):
   ```
   uv run uvicorn porous_core.api.app:app --reload
   ```
2. Інтерфейс (у папці `porous-web`):
   ```
   npm run dev
   ```

Відкрийте http://localhost:5173.
Документація API: http://127.0.0.1:8000/api/docs.

Під час розробки Vite перенаправляє запити `/api/...` на `http://127.0.0.1:8000`
(див. `vite.config.ts`).

## Структура

```
src/
├── main.tsx                 — точка входу
├── App.tsx                  — сторінка: форма + результати
├── App.css                  — стилі
├── api.ts                   — типи даних і запит до API
└── components/
    ├── ProblemForm.tsx      — форма постановки задачі
    ├── BoundaryInput.tsx    — вибір граничної умови
    ├── NumberField.tsx      — поле для числа
    └── SolutionChart.tsx    — графік u(x) з повзунком часу
```

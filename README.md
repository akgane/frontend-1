# FakeGuard — фронтенд системы выявления поддельных профилей

Учебный проект по курсу FrontEnd (Assignment 1): модульная SPA-архитектура на React.
Тема связана с магистерской диссертацией: интерфейс модератора, который проверяет профили,
помеченные ML-моделью как подозрительные.

## Стек
React 19 · TypeScript · Vite · Redux Toolkit + RTK Query · React Router · Recharts · Vitest + Testing Library

## Функциональные модули
| Модуль | Назначение |
|---|---|
| `features/auth` | вход, защита маршрутов |
| `features/dashboard` | сводка и графики (Recharts) |
| `features/review` | очередь проверки профилей, решения «Фейк / Настоящий» |
| `features/notifications` | уведомления (toast) |
| `features/settings` | порог подозрительности, имитация ошибок сервера |

## Установка и запуск
Нужен Node.js 18+.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit- и интеграционные тесты
npm run build      # production-сборка в dist/
```

Демо-вход: **moderator / 1234**.

## Данные (mock API)
По умолчанию приложение использует встроенный мок-сервер (`src/core/api/mockServer.ts`):
48 профилей, задержка ответа 500 мс. Чтобы проверить состояние ошибки, включите
«Имитировать ошибки сервера» на странице «Настройки».

Чтобы подключить реальный REST API, создайте `.env` по образцу `.env.example` и задайте `VITE_API_URL`.
Ожидаемые маршруты: `POST /auth/login`, `GET /stats`, `GET /profiles`, `POST /profiles/decision`.

## Структура
```
src/
  app/            store, router, Layout (composition root)
  core/           types, RTK Query API, baseQuery, mockServer
  shared/         переиспользуемые компоненты и хуки
  features/       auth · dashboard · review · notifications · settings
  __tests__/      тесты
docs/             архитектурная диаграмма
```

Правила зависимостей:
1. Фича импортирует другую фичу только через её `index.ts`.
2. `core` и `shared` не импортируют `features`.
3. Фичи подключают свои эндпоинты к общему API через `injectEndpoints`.
4. Container-компоненты работают с данными, Presenter-компоненты только рисуют props.

Диаграмма: `docs/architecture.png` (исходник `docs/architecture.dot`).

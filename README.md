# FakeGuard — Assignment 3: реактивная обработка данных, вложенная маршрутизация и RBAC

Продолжение проекта [FakeGuard](https://github.com/akgane/frontend-1) (Assignment 1–2): интерфейс модератора системы
выявления поддельных профилей. В Assignment 3 добавлены каталог профилей с серверным поиском через
**Redux Toolkit `createAsyncThunk`**, вложенные маршруты с параметрами и фильтрами в query string,
и **разграничение доступа для трёх ролей**. Работа лежит в ветке `assignment-3`.

## Assignment 3: кратко

| Требование | Где в коде |
|---|---|
| `createAsyncThunk` для API, состояния loading / success / error | `features/profiles/profilesSlice.ts`, `features/admin/adminSlice.ts`, `features/auth/authSlice.ts` |
| Связь асинхронных данных с роутингом | `features/profiles/useProfileSearch.ts` (URL → thunk), loader карточки в `app/routes.tsx` |
| Гонки и лишние запросы | `requestId`-проверка в reducer'ах, `abort()` в cleanup и через `request.signal`, `condition` (кэш 30 с, двойной клик), debounce 400 мс |
| Вложенные маршруты и общие layout'ы | `Layout` → `ProfilesLayout` → `ProfileDetailLayout`; `AdminLayout` |
| Динамические параметры | `/profiles/:profileId/(history\|similar)` |
| Фильтрация через query string | `features/profiles/searchParams.ts` (`?q&status&minScore&sort&page`) |
| Сохранение состояния навигации | фильтры в URL, ссылки сохраняют `search`, меню помнит последний поиск, возврат после входа на исходный URL, `ScrollRestoration` |
| Lazy-маршруты | `React.lazy` внутри guard'ов, `lazy` React Router для модуля профилей (`app/lazyPages.ts`, `app/routes.tsx`) |
| Роли, защищённые маршруты, ограничение модулей | `core/auth/permissions.ts`, `app/access.ts`, `features/auth/guards.tsx`, проверки в `core/api/mockServer.ts` |
| Тесты несанкционированного доступа | `src/__tests__/routing.rbac.test.tsx`, `src/__tests__/asyncThunks.test.ts` |

Документы: [спецификация ролей](docs/ROLES.md) · диаграммы `docs/img/fig-routes.png`, `docs/img/fig-flow.png`
(исходник `docs/diagrams/assignment3.html`) · отчёт `docs/Report_Assignment3.docx`.

Демо-входы (пароль `1234`): `admin` — администратор, `manager` — менеджер, `user` — пользователь.

---

# Assignment 2: профилирование и оптимизация производительности

Продолжение проекта [FakeGuard](https://github.com/akgane/frontend-1) (Assignment 1): интерфейс модератора системы
выявления поддельных профилей (тема магистерской диссертации). Здесь на странице «Проверка» показывается
**5000 профилей**, найденные узкие места исследованы профайлерами и устранены. Все изменения лежат в git-истории
отдельными коммитами и тегами, поэтому «до» и «после» можно собрать и сравнить.

## Версии (git-теги)

| Тег | Что внутри |
|---|---|
| `v0-baseline` | Исходная версия: 5000 строк, выбор строк, индекс риска, сводка. Без оптимизаций |
| `v1-memo` | `React.memo`, `useMemo`, `useCallback` |
| `v2-virtualization` | + виртуализация списка (`react-window`) |
| `v3-lazy` | + `React.lazy`/`Suspense`: route-level и component-level code splitting. **Итоговая версия** (`main`) |

```bash
git checkout v0-baseline   # посмотреть исходную версию
git checkout main          # вернуться к оптимизированной
```

## Запуск приложения

```bash
npm install
npm run dev        # http://localhost:5173, логины: admin / manager / user, пароль 1234
npm test           # 31 тест
npm run build      # production-сборка
```

Размер набора данных задаётся переменной `VITE_PROFILE_COUNT` (по умолчанию 5000, минимум по заданию — 2000).

## Что было «плохо» в baseline

| Проблема | Где | Симптом |
|---|---|---|
| Все 5000 строк в DOM (≈65 000 узлов) | `ProfileTable` | долгое монтирование, большой heap |
| Каждая строка без `memo` | `ProfileRow` | ввод символа / выбор чекбокса перерисовывает все 5000 строк |
| Новые колбэки на каждый рендер | `ReviewPage` | даже `memo` не помог бы |
| Фильтр, сортировка и сводка в теле компонента | `ReviewPage` | пересчёт на каждое нажатие клавиши |
| Дорогой индекс риска на каждый рендер строки | `computeRiskBreakdown` | основная CPU-нагрузка |
| Один бандл: recharts загружается даже на странице проверки и входа | `router.tsx` | большой initial JS |

## Что сделано

1. **`React.memo`** для `ProfileRow`, `ProfileTable`, `SummaryBar`.
2. **`useMemo`** для фильтрации/сортировки, сводки и индекса риска строки.
3. **`useCallback`** для `toggle` и `onDecision` (стабильные ссылки, иначе `memo` не срабатывает).
4. **Виртуализация** `react-window`: в DOM только видимые строки (~18 вместо 5000).
5. **Lazy loading**: страницы (`React.lazy` + `Suspense`), графики `recharts` — отдельный чанк;
   предзагрузка чанка при наведении на пункт меню.

## Измерения

Стенд лежит в `bench/`:

| Скрипт | Что делает |
|---|---|
| `bench/runtime.mjs` | React Profiler (production-profiling сборка), Event Timing, Long Tasks, heap; сценарии: монтирование, выбор строк, решение, фильтр, ввод в поиск. CPU ×4 замедление |
| `bench/lighthouse.mjs` | Lighthouse (mobile-эмуляция) для `/login` и `/review` |
| `bench/bundle.mjs` | размеры чанков raw/gzip, что грузится на старте |
| `bench/run.sh <tag> [reps]` | собирает тег во временном worktree и прогоняет всё; результаты в `bench/results/<tag>/` |

```bash
cd bench && npm install && cd ..
bash bench/run.sh v0-baseline 5
bash bench/run.sh v3-lazy 5
```

Нужен Chrome (`/usr/bin/google-chrome`; путь задан в скриптах). Итоговые таблицы, графики и выводы — в `docs/Report_Assignment2.docx`.

## Структура

```
src/
  app/            store, routes (дерево маршрутов, loader'ы), access (правила модулей), listeners (401/403), Layout, lazyPages
  core/           типы, auth/permissions (роли и права), api: http (транспорт), RTK Query, createApiThunk, mockServer
  shared/         компоненты, хуки, PerfProfiler (измерительная обёртка <Profiler>)
  features/       auth (guards) · profiles · admin · dashboard · review · notifications · settings
bench/            стенд измерений
docs/             отчёт, графики, скриншоты профилирования
```

# FakeGuard — спецификация ролей и прав (Assignment 3)

Источник истины в коде: [`src/core/auth/permissions.ts`](../src/core/auth/permissions.ts) (роли → права)
и [`src/app/access.ts`](../src/app/access.ts) (модули → правила доступа). Мок-сервер
([`src/core/api/mockServer.ts`](../src/core/api/mockServer.ts)) проверяет **те же** права для каждого запроса.

## Роли

| Роль | Код | Кто это | Демо-логин |
|---|---|---|---|
| Администратор | `admin` | управляет пользователями, ролями и системой; может всё | `admin` / `1234` |
| Менеджер | `manager` | старший модератор: принимает решения, ведёт очередь, видит журнал | `manager` / `1234` |
| Пользователь | `user` | аналитик: только просмотр статистики и каталога | `user` / `1234` |

Дополнительно: `analyst2` (user) и `blocked` (отключённый аккаунт — вход запрещён).

## Права

| Право | Что разрешает | user | manager | admin |
|---|---|:-:|:-:|:-:|
| `dashboard:view` | дашборд со статистикой | ✔ | ✔ | ✔ |
| `profiles:read` | каталог, поиск, карточка профиля | ✔ | ✔ | ✔ |
| `profiles:decide` | решение «фейк / настоящий» | — | ✔ | ✔ |
| `review:queue` | очередь проверки (5000 профилей, массовые решения) | — | ✔ | ✔ |
| `settings:threshold` | порог подозрительности | — | ✔ | ✔ |
| `audit:read` | журнал решений | — | ✔ | ✔ |
| `admin:users` | пользователи и роли | — | — | ✔ |
| `admin:system` | системные настройки (имитация сбоя API) | — | — | ✔ |

## Модули и маршруты

| Маршрут | Правило | user | manager | admin |
|---|---|:-:|:-:|:-:|
| `/` | `dashboard:view` | ✔ | ✔ | ✔ |
| `/profiles`, `/profiles/:id`, `…/history`, `…/similar` | `profiles:read` | ✔ (только чтение) | ✔ | ✔ |
| `/review` | `review:queue` | 403 | ✔ | ✔ |
| `/settings` | `settings:threshold` | 403 | ✔ | ✔ |
| `/admin` | любое из `admin:users`, `audit:read`, `admin:system` | 403 | ✔ → `/admin/audit` | ✔ → `/admin/users` |
| `/admin/users` | `admin:users` | 403 | 403 | ✔ |
| `/admin/audit` | `audit:read` | 403 | ✔ | ✔ |
| `/admin/system` | `admin:system` | 403 | 403 | ✔ |

## API (проверки на стороне сервера)

| Запрос | Право | Ошибки |
|---|---|---|
| `POST /auth/login` | — | 401 неверный пароль, 403 аккаунт отключён |
| `GET /auth/me` | любой вошедший | 401 |
| `GET /stats` | `dashboard:view` | 401/403 |
| `GET /profiles` | `review:queue` | 401/403 |
| `GET /profiles/search` | `profiles:read` | 400 неизвестная сортировка |
| `GET /profiles/:id` | `profiles:read` | 404 |
| `POST /profiles/decision` | `profiles:decide` | 403, 404 |
| `GET /audit` | `audit:read` | 403 |
| `GET /users`, `PATCH /users/:id` | `admin:users` | 403, 409 своя роль, 400 неизвестная роль |

Токен — `fg.<payload>.<подпись>`; в payload только логин и срок действия, **роль не хранится в токене**:
сервер берёт её из базы при каждом запросе, поэтому смена роли или отключение аккаунта действует сразу.

## Уровни защиты

1. **Аутентификация** — `ProtectedRoute`: без токена → `/login`, исходный адрес (с query string) сохраняется.
2. **Авторизация маршрута** — `RequireAccess rule={…}`: без прав → страница 403; lazy-чанк модуля не загружается.
3. **Loader'ы** — `guardedLoader` проверяет права до запроса (loader выполняется раньше, чем element-guard).
4. **UI-элементы** — меню, вкладки, кнопки решений скрыты через `Can` / `usePermission`.
5. **Сервер** — каждый запрос проверяется заново (401/403); клиентские проверки — только удобство.
6. **Реакция на 401/403** — listener middleware: 401 → выход и переход на вход, 403 → уведомление.

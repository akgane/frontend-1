import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { requestLog } from '../core/api/http';
import { SEARCH_DEBOUNCE_MS } from '../features/profiles/constants';
import { renderApp, storeAs } from './helpers';

const T = { timeout: 3000 };
const menu = () => within(screen.getByRole('navigation', { name: 'Главное меню' }));
const forbidden = () => screen.findByRole('alert', { name: 'Доступ запрещён' }, T);

describe('Защищённые маршруты и несанкционированный доступ', () => {
  it('гость → /login; после входа возврат на исходный адрес вместе с query string', async () => {
    const store = storeAs(null);
    const { router } = renderApp(store, '/profiles?status=confirmed&sort=age_asc');
    expect(await screen.findByRole('button', { name: 'Войти' }, T)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');

    await userEvent.type(screen.getByLabelText('Пароль'), '1234');
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/profiles'), T);
    expect(router.state.location.search).toBe('?status=confirmed&sort=age_asc');
    expect(await screen.findByLabelText('Статус', {}, T)).toHaveValue('confirmed');
  });

  it('неверный пароль: ошибка, вход не выполнен', async () => {
    renderApp(storeAs(null), '/login');
    await userEvent.type(await screen.findByLabelText('Пароль', {}, T), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
    expect(await screen.findByRole('alert', {}, T)).toHaveTextContent('Неверный логин или пароль');
  });

  it('отключённый аккаунт не может войти', async () => {
    renderApp(storeAs(null), '/login');
    const login = await screen.findByLabelText('Логин', {}, T);
    await userEvent.clear(login);
    await userEvent.type(login, 'blocked');
    await userEvent.type(screen.getByLabelText('Пароль'), '1234');
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
    expect(await screen.findByRole('alert', {}, T)).toHaveTextContent('отключена');
  });

  it('user: меню без закрытых модулей; прямой URL /review, /settings, /admin/users → 403', async () => {
    const store = storeAs('user');
    const { router } = renderApp(store, '/');
    await screen.findByRole('heading', { name: 'Дашборд' }, T);
    expect(menu().queryByText('Проверка')).toBeNull();
    expect(menu().queryByText('Управление')).toBeNull();
    expect(menu().getByText('Профили')).toBeInTheDocument();

    for (const url of ['/review', '/settings', '/admin/users', '/admin']) {
      await router.navigate(url);
      expect(await forbidden()).toHaveTextContent('Пользователь');
    }
    // защищённые данные даже не запрашивались
    expect(requestLog.some((r) => r.url === '/profiles' || r.url === '/users')).toBe(false);
  });

  it('manager: /admin ведёт в журнал, а вкладка пользователей закрыта', async () => {
    const store = storeAs('manager');
    const { router } = renderApp(store, '/admin');
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/audit'), T);
    const tabs = within(screen.getByRole('navigation', { name: 'Разделы управления' }));
    expect(tabs.queryByText('Пользователи и роли')).toBeNull();
    expect(tabs.getByText('Журнал решений')).toBeInTheDocument();

    await router.navigate('/admin/users');
    await forbidden();
  });

  it('admin: управление пользователями доступно', async () => {
    renderApp(storeAs('admin'), '/admin/users');
    const table = await screen.findByRole('table', { name: 'Пользователи' }, T);
    expect(within(table).getByText('manager')).toBeInTheDocument();
    expect(screen.getByLabelText('Роль admin')).toBeDisabled(); // свою роль менять нельзя
  });

  it('подмена роли в localStorage: UI открывается, но сервер отвечает 403', async () => {
    // токен настоящий (user), а роль в клиентском состоянии подменена на admin
    const store = storeAs('user', 'admin');
    renderApp(store, '/admin/users');
    expect(await screen.findByText('Недостаточно прав для этой операции', { selector: '.error-box p' }, T)).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Пользователи' })).toBeNull();
  });

  it('несуществующий адрес → 404', async () => {
    renderApp(storeAs('user'), '/nope/123');
    expect(await screen.findByRole('heading', { name: /404/ }, T)).toBeInTheDocument();
  });
});

describe('Вложенные маршруты, параметры и query string', () => {
  it('карточка по :profileId, вкладки сохраняют фильтры, список не перезапрашивается', async () => {
    const { router } = renderApp(storeAs('manager'), '/profiles/1?status=pending');
    expect(await screen.findByRole('article', { name: /Профиль user_10000/ }, T)).toBeInTheDocument();
    await screen.findByText(/Найдено:/, {}, T);
    const searchesBefore = requestLog.filter((r) => r.url.startsWith('/profiles/search')).length;

    await userEvent.click(screen.getByRole('link', { name: /История/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/profiles/1/history'), T);
    expect(router.state.location.search).toBe('?status=pending');
    expect(await screen.findByText('Решений по профилю ещё не было.', {}, T)).toBeInTheDocument();

    expect(requestLog.filter((r) => r.url.startsWith('/profiles/search')).length).toBe(searchesBefore);
  });

  it('user видит карточку только для чтения', async () => {
    renderApp(storeAs('user'), '/profiles/2');
    await screen.findByRole('article', {}, T);
    expect(screen.queryByRole('button', { name: 'Пометить как фейк' })).toBeNull();
    expect(screen.getByText(/только просмотр/)).toBeInTheDocument();
  });

  it('фильтр из select пишется в URL, поиск — с debounce (один запрос на серию нажатий)', async () => {
    const { router } = renderApp(storeAs('user'), '/profiles');
    await screen.findByText(/Найдено: 48/, {}, T);

    await userEvent.selectOptions(screen.getByLabelText('Статус'), 'pending');
    await waitFor(() => expect(router.state.location.search).toBe('?status=pending'), T);

    const before = requestLog.length;
    await userEvent.type(screen.getByLabelText('Поиск по имени'), '10007');
    await new Promise((r) => setTimeout(r, SEARCH_DEBOUNCE_MS + 100));
    await waitFor(() => expect(router.state.location.search).toBe('?q=10007&status=pending'), T);
    expect(await screen.findByText(/Найдено: 1/, {}, T)).toBeInTheDocument();
    // 5 нажатий → 1 запрос
    expect(requestLog.slice(before).filter((r) => r.url.startsWith('/profiles/search'))).toHaveLength(1);
  });

  it('StrictMode: двойной запуск эффекта не даёт двух выполненных запросов', async () => {
    renderApp(storeAs('user'), '/profiles?q=100', { strict: true });
    await screen.findByText(/Найдено: /, {}, T);
    const searches = requestLog.filter((r) => r.url.startsWith('/profiles/search'));
    expect(searches.filter((r) => !r.aborted)).toHaveLength(1);
  });

  it('некорректный :profileId и несуществующий профиль обрабатываются', async () => {
    const { router } = renderApp(storeAs('user'), '/profiles/abc');
    expect(await screen.findByText('Некорректный id профиля', {}, T)).toBeInTheDocument();
    await router.navigate('/profiles/99999');
    expect(await screen.findByText('Профиль #99999 не найден', {}, T)).toBeInTheDocument();
  });
});

import { requestLog, setMockLatencyFn } from '../core/api/http';
import { updateUser } from '../features/admin/adminSlice';
import { decideProfile, fetchProfile, searchProfiles } from '../features/profiles/profilesSlice';
import { DEFAULT_SEARCH } from '../features/profiles/searchParams';
import { makeStore } from '../app/store';
import { storeAs } from './helpers';

const params = (q: string) => ({ ...DEFAULT_SEARCH, q });
const searches = () => requestLog.filter((r) => r.url.startsWith('/profiles/search'));

describe('createAsyncThunk: состояния, гонки и лишние запросы', () => {
  it('loading → succeeded', async () => {
    const store = storeAs('user');
    const p = store.dispatch(searchProfiles({ params: params('') }));
    expect(store.getState().profiles.search.status).toBe('loading');
    await p;
    const s = store.getState().profiles.search;
    expect(s.status).toBe('succeeded');
    expect(s.result?.total).toBe(48);
    expect(s.result?.items).toHaveLength(25);
  });

  it('гонка: ответ старого (медленного) запроса не перезаписывает новый', async () => {
    // запрос «1» отвечает через 120 мс, запрос «10007» — через 10 мс
    setMockLatencyFn((url) => (url.includes('q=10007') ? 10 : 120));
    const store = storeAs('user');
    const slow = store.dispatch(searchProfiles({ params: params('1') }));
    const fast = store.dispatch(searchProfiles({ params: params('10007') }));
    await Promise.all([slow, fast]);
    const s = store.getState().profiles.search;
    expect(s.resultKey).toBe('q=10007');
    expect(s.result?.items.map((p) => p.username)).toEqual(['user_10007']);
  });

  it('abort: отменённый запрос не считается ошибкой и сохраняет прошлый результат', async () => {
    const store = storeAs('user');
    await store.dispatch(searchProfiles({ params: params('') }));
    const p = store.dispatch(searchProfiles({ params: params('100') }));
    p.abort();
    const action = await p;
    expect(searchProfiles.rejected.match(action) && action.meta.aborted).toBe(true);
    const s = store.getState().profiles.search;
    expect(s.status).toBe('succeeded');
    expect(s.error).toBeNull();
    expect(s.resultKey).toBe('');
    expect(searches()[searches().length - 1].aborted).toBe(true);
  });

  it('дедупликация: повтор тех же параметров берётся из кэша, force — перезапрашивает', async () => {
    const store = storeAs('user');
    await store.dispatch(searchProfiles({ params: params('') }));
    await store.dispatch(searchProfiles({ params: params('') }));
    expect(searches()).toHaveLength(1);
    await store.dispatch(searchProfiles({ params: params(''), force: true }));
    expect(searches()).toHaveLength(2);
  });

  it('error-состояние при сбое API', async () => {
    const store = storeAs('user');
    store.dispatch({ type: 'settings/setSimulateErrors', payload: true });
    await store.dispatch(searchProfiles({ params: params('') }));
    const s = store.getState().profiles.search;
    expect(s.status).toBe('failed');
    expect(s.error?.status).toBe(503);
  });

  it('решение: оптимистичное обновление и откат при 403 (роль user)', async () => {
    const store = storeAs('user');
    await store.dispatch(fetchProfile({ id: 1 }));
    const p = store.dispatch(decideProfile({ id: 1, status: 'confirmed' }));
    expect(store.getState().profiles.details[1].data?.profile.status).toBe('confirmed'); // оптимистично
    const res = await p;
    expect(res.payload).toMatchObject({ status: 403 });
    expect(store.getState().profiles.details[1].data?.profile.status).toBe('pending'); // откат
  });

  it('решение менеджера сохраняется; двойной клик не отправляет второй запрос', async () => {
    const store = storeAs('manager');
    await store.dispatch(fetchProfile({ id: 1 }));
    const a = store.dispatch(decideProfile({ id: 1, status: 'confirmed' }));
    const b = store.dispatch(decideProfile({ id: 1, status: 'confirmed' }));
    await Promise.all([a, b]);
    expect(requestLog.filter((r) => r.url === '/profiles/decision')).toHaveLength(1);
    await new Promise((r) => setTimeout(r, 50)); // фоновое обновление карточки (история)
    const detail = store.getState().profiles.details[1].data!;
    expect(detail.profile.status).toBe('confirmed');
    expect(detail.history[0]).toMatchObject({ by: 'manager', status: 'confirmed' });
  });

  it('поддельный токен → 401 → сессия завершается автоматически', async () => {
    // берём настоящий токен пользователя и подменяем в нём sub на admin; подпись остаётся старой
    const [prefix, payload, sig] = storeAs('user').getState().auth.token!.split('.');
    const forgedPayload = btoa(JSON.stringify({ ...JSON.parse(atob(payload)), sub: 'admin' }));
    const tampered = makeStore({
      auth: { token: `${prefix}.${forgedPayload}.${sig}`, user: { id: 1, username: 'admin', displayName: 'x', role: 'admin' }, status: 'idle', error: null },
    });
    const res = await tampered.dispatch(searchProfiles({ params: params('') }));
    expect(res.payload).toMatchObject({ status: 401 });
    expect(tampered.getState().auth.token).toBeNull();
  });

  it('смена роли администратором действует сразу (роль не хранится в токене)', async () => {
    const user = storeAs('user');
    await user.dispatch(fetchProfile({ id: 1 }));
    expect((await user.dispatch(decideProfile({ id: 1, status: 'confirmed' }))).payload).toMatchObject({ status: 403 });

    const admin = storeAs('admin');
    await admin.dispatch(updateUser({ id: 3, role: 'manager' }));
    // тот же токен пользователя, без повторного входа
    const res = await user.dispatch(decideProfile({ id: 1, status: 'confirmed' }));
    expect(decideProfile.fulfilled.match(res)).toBe(true);
  });
});

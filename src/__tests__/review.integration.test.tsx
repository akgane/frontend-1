import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { makeStore } from '../app/store';
import { ReviewPage } from '../features/review';
import { NotificationCenter } from '../features/notifications';
import { resetMockDb } from '../core/api/mockServer';

describe('ReviewPage + мок-API', () => {
  beforeEach(() => resetMockDb());

  it('показывает loading, затем данные, а решение вызывает уведомление', async () => {
    const store = makeStore();
    render(
      <Provider store={store}>
        <ReviewPage />
        <NotificationCenter />
      </Provider>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Загрузка');
    const buttons = await screen.findAllByRole('button', { name: 'Фейк' }, { timeout: 3000 });
    await userEvent.click(buttons[0]);
    await waitFor(() => expect(screen.getByText(/помечен как фейк/)).toBeInTheDocument(), { timeout: 3000 });
  });

  it('показывает ошибку при сбое API', async () => {
    const store = makeStore();
    store.dispatch({ type: 'settings/setSimulateErrors', payload: true });
    render(
      <Provider store={store}>
        <ReviewPage />
      </Provider>,
    );
    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toHaveTextContent('недоступен');
  });
});

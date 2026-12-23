import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HttpError, auditor, mockApi, officer, owner, renderApp } from './support';

const dashboard = { 'GET /teams/compliance': [], 'GET /violations': [] };

describe('autentificarea și rutarea', () => {
  it('trimite la login, apoi înapoi la pagina cerută', async () => {
    mockApi({ 'GET /users/me': owner, 'GET /resources?provider=AWS': [], 'GET /teams': [] });
    const router = renderApp('/resources?provider=AWS');
    await userEvent.type(await screen.findByLabelText('Nume de utilizator'), ' emanuel ');
    await userEvent.click(screen.getByRole('button', { name: 'Intră în cont' }));
    expect(await screen.findByRole('heading', { name: 'Resurse cloud' })).toBeVisible();
    expect(router.state.location.search).toBe('?provider=AWS');
    expect(localStorage.getItem('cloudguard.user')).toBe('emanuel');
  });

  it('arată eroarea API pentru un utilizator inexistent', async () => {
    mockApi({ 'GET /users/me': new HttpError(401, 'Utilizatorul nimeni nu există') });
    renderApp('/login');
    await userEvent.type(screen.getByLabelText('Nume de utilizator'), 'nimeni{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Utilizatorul nimeni nu există');
  });

  it('nu trimite nume pe care antetul HTTP nu le acceptă', async () => {
    const calls = mockApi({});
    renderApp('/login');
    await userEvent.type(screen.getByLabelText('Nume de utilizator'), 'ștefan{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('fără spații sau diacritice');
    expect(calls).toHaveLength(0);
  });

  it('uită utilizatorul salvat doar dacă nu mai există, nu și când serverul este oprit', async () => {
    mockApi({ 'GET /users/me': new HttpError(401, 'nu există') });
    renderApp('/', owner);
    await screen.findByLabelText('Nume de utilizator');
    expect(localStorage.getItem('cloudguard.user')).toBeNull();

    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    renderApp('/', owner);
    await waitFor(() => expect(screen.getAllByLabelText('Nume de utilizator')).toHaveLength(2));
    expect(localStorage.getItem('cloudguard.user')).toBe('emanuel');
  });

  it('meniul de audit apare doar pentru ofițer și auditor', async () => {
    mockApi({ ...dashboard, 'GET /users/me': owner });
    renderApp('/', owner);
    await screen.findByText('Ieși din cont');
    expect(screen.queryByRole('link', { name: 'Jurnal de audit' })).toBeNull();
  });

  it('la ieșire uită utilizatorul și următorul ajunge la panou, nu la pagina celui dinainte', async () => {
    let current = auditor;
    mockApi({ ...dashboard, 'GET /users/me': () => current, 'GET /audit': [] });
    renderApp('/audit', auditor);
    await userEvent.click(await screen.findByRole('button', { name: 'Ieși din cont' }));
    current = officer;
    await userEvent.type(await screen.findByLabelText('Nume de utilizator'), 'delia{Enter}');
    expect(await screen.findByRole('heading', { name: 'Panou de conformitate' })).toBeVisible();
  });

  it.each(['/pagina-lipsa', '/resources/abc'])('arată „Pagina nu există” pentru %s', async (path) => {
    mockApi({ 'GET /users/me': owner });
    renderApp(path, owner);
    expect(await screen.findByRole('heading', { name: 'Pagina nu există' })).toBeVisible();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { createApi } from '../../src/api/consumers';
import { HttpClient } from '../../src/api/httpClient';
import { HttpError, mockApi } from './support';

describe('consumatorii REST', () => {
  it('trimit identitatea în X-User și filtrele completate în adresă', async () => {
    const calls = mockApi({ 'GET /resources?environment=PRODUCTION&team=Date+%26+AI': [] });
    await createApi('delia').resources.findAll({ environment: 'PRODUCTION', provider: undefined, team: 'Date & AI' });
    expect(calls).toEqual([expect.objectContaining({ user: 'delia', method: 'GET' })]);
  });

  it('nu trimit X-User când nu există utilizator', async () => {
    const calls = mockApi({ 'GET /teams': [] });
    await createApi().teams.findAll();
    expect(calls[0]?.user).toBeNull();
  });

  it('trimit corpul JSON al operațiilor de workflow', async () => {
    const calls = mockApi({ 'POST /violations/7/risk-exception': {} });
    await createApi('emanuel').violations.requestException(7, 'motiv', '2027-03-31');
    expect(calls[0]?.body).toEqual({ justification: 'motiv', validUntil: '2027-03-31' });
  });

  it('acceptă răspunsul 204 fără corp la ștergere', async () => {
    mockApi({ 'DELETE /resources/1': undefined });
    await expect(createApi('emanuel').resources.remove(1)).resolves.toBeUndefined();
  });

  it('transformă eroarea API în ApiError cu status, mesaj și listă', async () => {
    mockApi({ 'GET /x': new HttpError(400, 'Date invalide', ['a', 'b']) });
    await expect(new HttpClient().get('/x')).rejects.toMatchObject({
      status: 400, message: 'Date invalide', errors: ['a', 'b'],
    });
  });

  it('explică lipsa serverului, fie că rețeaua cade, fie că proxy-ul răspunde fără JSON', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(new HttpClient().get('/x')).rejects.toMatchObject({ status: 0, message: /Serverul nu răspunde/ });
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 502 })));
    await expect(new HttpClient().get('/x')).rejects.toMatchObject({ status: 502, message: /Serverul nu răspunde/ });
  });
});

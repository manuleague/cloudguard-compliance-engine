import type { ApiErrorDto } from '../model/dto';

/** Eroare venită de la API (sau de la rețea, cu status 0). */
export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly errors: string[] = []) {
    super(message);
    this.name = 'ApiError';
  }
}

type Query = Record<string, string | undefined>;

/** Partea comună a consumatorilor REST: adresa, antetul X-User, JSON și erorile. */
export class HttpClient {
  constructor(private readonly username?: string, private readonly baseUrl = '/api') {}

  get<T>(path: string, query: Query = {}): Promise<T> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
    return this.send<T>('GET', params.size ? `${path}?${params}` : path);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.send<T>('POST', path, body);
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.send<T>('PUT', path, body);
  }

  delete(path: string): Promise<void> {
    return this.send<void>('DELETE', path);
  }

  private async send<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (this.username) headers['X-User'] = this.username;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response: Response;
    try {
      response = await fetch(this.baseUrl + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'Serverul nu răspunde. Verifică dacă backendul este pornit.');
    }

    const text = await response.text();
    if (!response.ok) throw toApiError(response.status, text);
    return (text ? JSON.parse(text) : undefined) as T;
  }
}

function toApiError(status: number, text: string): ApiError {
  try {
    const error = JSON.parse(text) as ApiErrorDto;
    return new ApiError(status, error.message, error.errors ?? []);
  } catch {
    // Răspuns fără corpul JSON al backendului: proxy-ul nu a ajuns la el.
    return new ApiError(status, status >= 500
      ? 'Serverul nu răspunde. Verifică dacă backendul este pornit.'
      : `Cererea a eșuat (cod ${status})`);
  }
}

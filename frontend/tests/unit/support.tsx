import { render } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { SessionProvider } from '../../src/controllers/session';
import type { PolicyDto, ResourceDto, TeamDto, UserDto, ViolationDto } from '../../src/model/dto';
import { routes } from '../../src/routes';

export const teams: TeamDto[] = [{ id: 1, name: 'Platform' }, { id: 2, name: 'Marketing' }];
export const owner: UserDto = { id: 1, username: 'emanuel', email: 'emanuel@firma.ro', role: 'RESOURCE_OWNER', teamId: 1 };
export const officer: UserDto = { id: 2, username: 'delia', email: 'delia@firma.ro', role: 'SECURITY_OFFICER' };
export const auditor: UserDto = { id: 3, username: 'auditor', email: 'auditor@firma.ro', role: 'AUDITOR' };

export const resource: ResourceDto = {
  id: 1, externalId: 'aws-rds-orders', name: 'orders-db', resourceType: 'DATABASE', environment: 'PRODUCTION',
  provider: 'AWS', configuration: { encryptionEnabled: false, publicAccess: false, openPorts: [5432] },
  teamId: 1, policyCodes: ['NIS2-ENC-001'], complianceScore: 60,
};

export const policy: PolicyDto = {
  id: 1, code: 'NIS2-ENC-001', title: 'Bazele de date trebuie să fie criptate', ruleAttribute: 'encryptionEnabled',
  expectedValue: 'true', applicableType: 'DATABASE', baseSeverity: 'HIGH', frameworkCode: 'NIS2',
};

export const violation: ViolationDto = {
  id: 7, resourceId: 1, resourceName: 'orders-db', policyCode: 'NIS2-ENC-001', severity: 'CRITICAL', status: 'OPEN',
  active: true, detectedAt: '2026-12-01T10:00:00', slaDueAt: '2099-12-02T10:00:00', timeToResolveHours: 0,
};

export interface Call {
  method: string;
  path: string;
  user: string | null;
  body: unknown;
}

type Reply = unknown | ((call: Call) => unknown);

export class HttpError {
  constructor(readonly status: number, readonly message: string, readonly errors?: string[]) {}
}

/** Înlocuiește `fetch` cu răspunsuri pregătite, pe chei de forma „GET /resources”; întoarce cererile făcute. */
export function mockApi(replies: Record<string, Reply>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const call: Call = {
      method: init.method ?? 'GET',
      path: url.replace(/^\/api/, ''),
      user: new Headers(init.headers).get('X-User'),
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    calls.push(call);
    const key = `${call.method} ${call.path}`;
    const reply = key in replies ? replies[key] : new HttpError(404, `Fără răspuns pregătit pentru ${key}`);
    const value: unknown = typeof reply === 'function' ? reply(call) : reply;
    if (value instanceof HttpError) {
      return Response.json({ status: value.status, message: value.message, errors: value.errors }, { status: value.status });
    }
    return value === undefined ? new Response(null, { status: 204 }) : Response.json(value);
  });
  return calls;
}

/** Pornește aplicația întreagă la o adresă; cu `user`, ca și cum ar fi deja autentificat. */
export function renderApp(path: string, user?: UserDto) {
  if (user) localStorage.setItem('cloudguard.user', user.username);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<SessionProvider><RouterProvider router={router} /></SessionProvider>);
  return router;
}

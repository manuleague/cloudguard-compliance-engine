import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ViolationDto } from '../../src/model/dto';
import { HttpError, mockApi, officer, owner, policy, renderApp, resource, teams, violation } from './support';

describe('panoul', () => {
  const data = {
    'GET /teams/compliance': [
      { teamId: 1, teamName: 'Platform', resourceCount: 3, activeViolations: 1, averageComplianceScore: 86.7 },
      { teamId: 2, teamName: 'Marketing', resourceCount: 0, activeViolations: 0, averageComplianceScore: 100 },
    ],
    'GET /violations': [violation, { ...violation, id: 8, active: false, status: 'RESOLVED' }],
  };

  it('afișează scorurile, numără doar încălcările active și rulează evaluarea', async () => {
    const calls = mockApi({
      ...data,
      'GET /users/me': officer,
      'POST /assessments': { resourcesChecked: 3, checksPerformed: 3, newViolationCount: 1, newViolations: [] },
    });
    renderApp('/', officer);
    expect(await screen.findByRole('meter', { name: 'Scorul echipei Platform' })).toHaveAttribute('aria-valuenow', '86.7');
    expect(screen.getByText('fără resurse')).toBeVisible();
    expect(within(screen.getByLabelText('Rezumat')).getByText('Încălcări active').nextSibling).toHaveTextContent('1');

    await userEvent.click(screen.getByRole('button', { name: 'Rulează evaluarea' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Resurse: 3, verificări: 3, încălcări noi: 1.');
    expect(calls.filter((call) => call.path === '/teams/compliance')).toHaveLength(2);
  });

  it('nu oferă evaluarea unui administrator de resurse', async () => {
    mockApi({ ...data, 'GET /users/me': owner });
    renderApp('/', owner);
    await screen.findByText('Scorul mediu pe echipă');
    expect(screen.queryByRole('button', { name: 'Rulează evaluarea' })).toBeNull();
  });
});

describe('resursele', () => {
  const lists = { 'GET /teams': teams, 'GET /resources': [resource], 'GET /users/me': owner };

  it('filtrul ales ajunge în adresă și în cererea către API', async () => {
    mockApi({ ...lists, 'GET /resources?provider=GCP': [] });
    const router = renderApp('/resources', owner);
    expect(await screen.findByRole('link', { name: 'orders-db' })).toBeVisible();
    await userEvent.selectOptions(screen.getByLabelText('Furnizor'), 'GCP');
    expect(await screen.findByText('Nicio resursă pentru filtrele alese.')).toBeVisible();
    expect(router.state.location.search).toBe('?provider=GCP');
  });

  it('formularul oprește datele greșite, apoi trimite resursa și deschide pagina ei', async () => {
    const calls = mockApi({
      ...lists, 'POST /resources': resource, 'GET /resources/1': resource, 'GET /resources/1/violations': [],
      'GET /policies?type=DATABASE': [policy],
    });
    renderApp('/resources/new', owner);
    await userEvent.click(await screen.findByRole('button', { name: 'Salvează' }));
    expect(screen.getByLabelText('Nume')).toBeInvalid();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);

    await userEvent.type(screen.getByLabelText('Nume'), 'orders-db');
    await userEvent.type(screen.getByLabelText('ID extern'), 'aws-rds-orders');
    await userEvent.selectOptions(screen.getByLabelText('Tip'), 'DATABASE');
    await userEvent.click(screen.getByLabelText('Criptare activă'));
    await userEvent.type(screen.getByLabelText('Porturi deschise'), '5432, 22');
    await userEvent.click(screen.getByRole('button', { name: 'Salvează' }));

    expect(await screen.findByRole('heading', { name: 'orders-db' })).toBeVisible();
    expect(calls.find((call) => call.method === 'POST')).toMatchObject({
      user: 'emanuel',
      body: { type: 'DATABASE', configuration: { encryptionEnabled: false, publicAccess: false, openPorts: [22, 5432] } },
    });
  });

  it('păstrează formularul completat când API-ul respinge datele', async () => {
    mockApi({ ...lists, 'POST /resources': new HttpError(400, 'Date invalide', ['Există deja o resursă cu ID-ul extern x']) });
    renderApp('/resources/new', owner);
    await userEvent.type(await screen.findByLabelText('Nume'), 'orders-db');
    await userEvent.type(screen.getByLabelText('ID extern'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Salvează' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Există deja o resursă');
    expect(screen.getByLabelText('Nume')).toHaveValue('orders-db');
  });

  it('administratorul altei echipe nu vede butoanele de modificare', async () => {
    mockApi({
      ...lists, 'GET /users/me': { ...owner, teamId: 2 }, 'GET /resources/1': resource,
      'GET /resources/1/violations': [], 'GET /policies?type=DATABASE': [],
    });
    renderApp('/resources/1', owner);
    await screen.findByRole('heading', { name: 'orders-db' });
    expect(screen.queryByRole('link', { name: 'Modifică' })).toBeNull();
  });
});

describe('încălcarea', () => {
  /** Un mic backend cu stare: acțiunile schimbă încălcarea pe care o citește pagina. */
  function workflow(user: typeof owner, start: ViolationDto) {
    let current = start;
    const move = (change: Partial<ViolationDto>) => () => (current = { ...current, ...change });
    return mockApi({
      'GET /users/me': user,
      'GET /violations/7': () => current,
      'GET /resources/1': resource,
      'GET /policies/NIS2-ENC-001': policy,
      'GET /audit/ComplianceViolation/7': [],
      'POST /violations/7/review': move({ status: 'UNDER_REVIEW', assignedTo: user.username }),
      'POST /violations/7/resolve': move({
        status: 'RESOLVED', active: false, resolvedAt: '2026-12-01T15:00:00', timeToResolveHours: 5,
        resolution: 'Am activat criptarea discului',
      }),
      'POST /violations/7/risk-exception/approve': move({ status: 'RISK_ACCEPTED', active: false }),
    });
  }

  it('trece prin analiză și rezolvare, cu justificare de minimum 20 de caractere', async () => {
    const calls = workflow(owner, violation);
    renderApp('/violations/7', owner);
    await userEvent.click(await screen.findByRole('button', { name: 'Începe analiza' }));
    await userEvent.type(await screen.findByLabelText('Justificare'), 'prea scurt');
    await userEvent.click(screen.getByRole('button', { name: 'Marchează ca rezolvată' }));
    expect(screen.getByLabelText('Justificare')).toBeInvalid();
    expect(calls.some((call) => call.path.endsWith('/resolve'))).toBe(false);

    await userEvent.clear(screen.getByLabelText('Justificare'));
    await userEvent.type(screen.getByLabelText('Justificare'), 'Am activat criptarea discului');
    await userEvent.click(screen.getByRole('button', { name: 'Marchează ca rezolvată' }));
    expect(await screen.findByText('Rezolvată', { selector: '.badge' })).toBeVisible();
    expect(screen.getByText('Fluxul s-a încheiat.')).toBeVisible();
  });

  it('ofițerul aprobă o excepție în așteptare', async () => {
    const calls = workflow(officer, {
      ...violation, status: 'UNDER_REVIEW', assignedTo: 'emanuel',
      riskException: { id: 1, status: 'PENDING', justification: 'Migrare CDN în curs', validUntil: '2027-03-31' },
    });
    renderApp('/violations/7', officer);
    await userEvent.click(await screen.findByRole('button', { name: 'Aprobă excepția' }));
    expect(await screen.findByText('Risc acceptat')).toBeVisible();
    expect(calls.find((call) => call.path.endsWith('/approve'))?.user).toBe('delia');
  });
});

import { describe, expect, it } from 'vitest';
import type { RiskExceptionDto, ViolationDto } from '../../src/model/dto';
import {
  emptyResourceForm, isOverdue, isoDateInDays, parsePorts, toResourceForm, toResourceWrite, validateJustification,
  validatePolicy, validateResource, validateUser, violationActions,
} from '../../src/model/rules';
import { auditor, officer, owner, resource, violation } from './support';

describe('porturile', () => {
  it.each([
    ['', []], ['443', [443]], [' 443, 22 ,443,', [22, 443]], ['1,65535', [1, 65535]],
  ])('citește „%s”', (text, expected) => expect(parsePorts(text)).toEqual(expected));

  it.each(['0', '65536', 'http', '22;443', '-1', '2.5'])('respinge „%s”', (text) => expect(parsePorts(text)).toBeNull());
});

describe('formularul de resursă', () => {
  it('se transformă în corpul cererii, cu „type” în loc de „resourceType”', () => {
    expect(toResourceWrite(toResourceForm(resource))).toEqual({
      externalId: 'aws-rds-orders', name: 'orders-db', type: 'DATABASE', environment: 'PRODUCTION', provider: 'AWS',
      configuration: { encryptionEnabled: false, publicAccess: false, openPorts: [5432] },
    });
  });

  it('cere nume, ID extern și porturi valide', () => {
    expect(Object.keys(validateResource({ ...emptyResourceForm, name: ' ab ', openPorts: 'x' })).sort())
      .toEqual(['externalId', 'name', 'openPorts']);
    expect(validateResource(toResourceForm(resource))).toEqual({});
  });
});

describe('celelalte validări', () => {
  const policyForm = {
    code: 'NIS2-ENC-002', title: 'Titlu', ruleAttribute: 'openPorts', expectedValue: '443',
    applicableType: 'DATABASE', baseSeverity: 'LOW',
  } as const;

  it('politica: formatul codului (V3) și porturile așteptate', () => {
    expect(validatePolicy(policyForm)).toEqual({});
    expect(validatePolicy({ ...policyForm, code: 'nis2-enc-2' })).toHaveProperty('code');
    expect(validatePolicy({ ...policyForm, expectedValue: '' })).toHaveProperty('expectedValue');
  });

  it('utilizatorul: echipa e obligatorie doar pentru administratorul de resurse', () => {
    const form = { username: 'ana', email: 'ana@firma.ro', teamId: null };
    expect(validateUser({ ...form, role: 'RESOURCE_OWNER' })).toHaveProperty('teamId');
    expect(validateUser({ ...form, role: 'AUDITOR' })).toEqual({});
    expect(validateUser({ ...form, role: 'AUDITOR', username: 'ștefan' })).toHaveProperty('username');
  });

  it('justificarea: minimum 20 de caractere fără spațiile de la capete (V4)', () => {
    expect(validateJustification(`${'a'.repeat(19)}     `)).toBeDefined();
    expect(validateJustification('a'.repeat(20))).toBeUndefined();
    expect(validateJustification('a'.repeat(1001))).toBeDefined();
  });

  it('data peste n zile trece corect peste sfârșitul anului', () => {
    expect(isoDateInDays(1, new Date(2026, 11, 31, 23, 59))).toBe('2027-01-01');
  });
});

describe('acțiunile permise pentru o încălcare', () => {
  const none = { startReview: false, resolve: false, requestException: false, decideException: false };
  const inReview: ViolationDto = { ...violation, status: 'UNDER_REVIEW', assignedTo: 'emanuel' };
  const exception: RiskExceptionDto = { id: 1, status: 'PENDING', justification: 'x', validUntil: '2027-01-01' };
  const pending: ViolationDto = { ...inReview, riskException: exception };

  it('OPEN: o preia ofițerul sau administratorul echipei', () => {
    expect(violationActions(owner, violation, resource)).toEqual({ ...none, startReview: true });
    expect(violationActions(officer, violation, resource)).toEqual({ ...none, startReview: true });
    expect(violationActions({ ...owner, teamId: 2 }, violation, resource)).toEqual(none);
    expect(violationActions(auditor, violation, resource)).toEqual(none);
  });

  it('UNDER_REVIEW: doar administratorul rezolvă sau cere excepție', () => {
    expect(violationActions(owner, inReview, resource)).toEqual({ ...none, resolve: true, requestException: true });
    expect(violationActions(officer, inReview, resource)).toEqual(none);
  });

  it('excepție în așteptare: decide un ofițer, altul decât solicitantul (A3)', () => {
    expect(violationActions(owner, pending, resource)).toEqual(none);
    expect(violationActions(officer, pending, resource)).toEqual({ ...none, decideException: true });
    expect(violationActions(officer, { ...pending, assignedTo: 'delia' }, resource)).toEqual(none);
  });

  it('excepție respinsă: se mai poate doar rezolva', () => {
    const rejected: ViolationDto = { ...inReview, riskException: { ...exception, status: 'REJECTED' } };
    expect(violationActions(owner, rejected, resource)).toEqual({ ...none, resolve: true });
  });

  it('termenul depășit contează doar cât timp încălcarea este activă', () => {
    const late: ViolationDto = { ...violation, slaDueAt: '2020-01-01T00:00:00' };
    expect(isOverdue(late)).toBe(true);
    expect(isOverdue({ ...late, active: false })).toBe(false);
    expect(isOverdue(violation)).toBe(false);
  });
});

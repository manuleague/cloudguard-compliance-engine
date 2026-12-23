import type {
  FrameworkWriteDto, NewUserDto, PolicyWriteDto, ResourceFilter, ViolationFilter,
} from '../model/dto';
import {
  canReadAudit, isOfficer, isOverdue, ownsResource, parsePorts, toResourceWrite, violationActions, type ResourceForm,
} from '../model/rules';
import { useAuthenticated } from './session';
import { useAction } from './useAction';
import { useLoader } from './useLoader';

/*
 * Controllerele UIX: câte un hook pentru fiecare pagină. Leagă acțiunile utilizatorului de
 * consumatorii REST și dau paginilor doar date gata de afișat și funcții de apelat.
 */

export function useDashboardController() {
  const { user, api } = useAuthenticated();
  const action = useAction();
  const loader = useLoader(async () => {
    const [teams, violations] = await Promise.all([api.teams.compliance(), api.violations.findAll()]);
    const active = violations.filter((violation) => violation.active);
    return { teams, active, overdue: active.filter((violation) => isOverdue(violation)) };
  }, [api]);

  const runAssessment = () => action.run(async () => {
    const result = await api.assessments.run();
    await loader.reload();
    return `Evaluare terminată. Resurse: ${result.resourcesChecked}, verificări: ${result.checksPerformed}, `
      + `încălcări noi: ${result.newViolationCount}.`;
  });

  return { ...loader, action, canAssess: isOfficer(user), runAssessment };
}

export function useResourcesController(filter: ResourceFilter) {
  const { api } = useAuthenticated();
  const { environment, provider, team } = filter;
  const teams = useLoader(() => api.teams.findAll(), [api]);
  const resources = useLoader(
    () => api.resources.findAll({ environment, provider, team }), [api, environment, provider, team]);
  return { resources, teams: teams.data ?? [] };
}

export function useResourceController(id: number) {
  const { user, api } = useAuthenticated();
  const action = useAction();
  const loader = useLoader(async () => {
    const [resource, violations, teams] = await Promise.all([
      api.resources.findById(id), api.resources.violationsOf(id), api.teams.findAll(),
    ]);
    const policies = await api.policies.findAll(resource.resourceType);
    return {
      resource,
      violations,
      teamName: teams.find((team) => team.id === resource.teamId)?.name ?? `#${resource.teamId}`,
      assignable: policies.filter((policy) => !resource.policyCodes.includes(policy.code)),
    };
  }, [api, id]);

  const assignPolicy = (code: string) => action.run(async () => {
    await api.resources.assignPolicy(id, code);
    await loader.reload();
    return `Politica ${code} a fost asociată resursei.`;
  });

  return {
    ...loader,
    action,
    canEdit: loader.data !== undefined && ownsResource(user, loader.data.resource),
    canAssign: isOfficer(user),
    assignPolicy,
    remove: () => action.run(() => api.resources.remove(id)),
  };
}

/** Formularul de resursă: fără id adaugă (US-01), cu id modifică (FR-02). */
export function useResourceFormController(id: number | undefined) {
  const { user, api } = useAuthenticated();
  const action = useAction();
  const loader = useLoader(async () => (id === undefined ? undefined : api.resources.findById(id)), [api, id]);

  const save = async (form: ResourceForm): Promise<number | undefined> => {
    let savedId: number | undefined;
    await action.run(async () => {
      const data = toResourceWrite(form);
      savedId = (id === undefined ? await api.resources.create(data) : await api.resources.update(id, data)).id;
    });
    return savedId;
  };

  return { ...loader, action, save, canEdit: loader.data === undefined || ownsResource(user, loader.data) };
}

export function useViolationsController(filter: ViolationFilter, onlyOverdue: boolean) {
  const { api } = useAuthenticated();
  const { status, severity } = filter;
  return useLoader(async () => {
    if (!onlyOverdue) return api.violations.findAll({ status, severity });
    const overdue = await api.violations.findOverdue();
    return overdue.filter((v) => (!status || v.status === status) && (!severity || v.severity === severity));
  }, [api, status, severity, onlyOverdue]);
}

export function useViolationController(id: number) {
  const { user, api } = useAuthenticated();
  const action = useAction();
  const loader = useLoader(async () => {
    const violation = await api.violations.findById(id);
    const [resource, policy, history] = await Promise.all([
      api.resources.findById(violation.resourceId),
      api.policies.findByCode(violation.policyCode),
      canReadAudit(user) ? api.audit.historyOf('ComplianceViolation', id) : undefined,
    ]);
    return { violation, resource, policy, history, can: violationActions(user, violation, resource) };
  }, [api, user, id]);

  const perform = (operation: () => Promise<unknown>, message: string) => action.run(async () => {
    await operation();
    await loader.reload();
    return message;
  });

  return {
    ...loader,
    action,
    startReview: () => perform(() => api.violations.startReview(id), 'Ai preluat încălcarea. Este acum în analiză.'),
    resolve: (justification: string) =>
      perform(() => api.violations.resolve(id, justification), 'Încălcarea a fost rezolvată.'),
    requestException: (justification: string, validUntil: string) => perform(
      () => api.violations.requestException(id, justification, validUntil),
      'Cererea de excepție a fost trimisă ofițerului de securitate.'),
    approve: () => perform(() => api.violations.approveException(id), 'Excepția a fost aprobată. Riscul este acceptat.'),
    reject: () => perform(
      () => api.violations.rejectException(id), 'Excepția a fost respinsă. Încălcarea rămâne în analiză.'),
  };
}

export function useFrameworksController() {
  const { user, api } = useAuthenticated();
  const action = useAction();
  const loader = useLoader(() => api.frameworks.findAll(), [api]);

  const createFramework = (form: FrameworkWriteDto) => action.run(async () => {
    const saved = await api.frameworks.create({ ...form, code: form.code.trim(), name: form.name.trim() });
    await loader.reload();
    return `Cadrul ${saved.code} a fost definit.`;
  });

  const addPolicy = (frameworkCode: string, form: PolicyWriteDto) => action.run(async () => {
    const expectedValue = form.ruleAttribute === 'openPorts'
      ? (parsePorts(form.expectedValue) ?? []).join(',') : form.expectedValue;
    const saved = await api.frameworks.addPolicy(
      frameworkCode, { ...form, code: form.code.trim(), title: form.title.trim(), expectedValue });
    await loader.reload();
    return `Politica ${saved.code} a fost adăugată în ${frameworkCode}.`;
  });

  return { ...loader, action, canDefine: isOfficer(user), createFramework, addPolicy };
}

export function useOrganizationController() {
  const { user, api } = useAuthenticated();
  const action = useAction();
  const loader = useLoader(async () => {
    const [teams, users] = await Promise.all([api.teams.findAll(), api.users.findAll()]);
    return { teams, users };
  }, [api]);

  const createTeam = (name: string) => action.run(async () => {
    const saved = await api.teams.create(name.trim());
    await loader.reload();
    return `Echipa ${saved.name} a fost creată.`;
  });

  const createUser = (form: NewUserDto) => action.run(async () => {
    const saved = await api.users.create({ ...form, username: form.username.trim(), email: form.email.trim() });
    await loader.reload();
    return `Utilizatorul ${saved.username} a fost creat.`;
  });

  return { ...loader, action, canManage: isOfficer(user), createTeam, createUser };
}

export function useAuditController() {
  const { api } = useAuthenticated();
  return useLoader(() => api.audit.findAll(), [api]);
}

import type {
  Environment, ExceptionStatus, ObligationLevel, ResourceType, RuleAttribute, Severity, UserRole, ViolationStatus,
} from './dto';

export const roleLabels: Record<UserRole, string> = {
  SECURITY_OFFICER: 'Ofițer de securitate',
  RESOURCE_OWNER: 'Administrator de resurse',
  AUDITOR: 'Auditor',
};

export const resourceTypeLabels: Record<ResourceType, string> = {
  VIRTUAL_MACHINE: 'Mașină virtuală',
  STORAGE_BUCKET: 'Bucket de stocare',
  DATABASE: 'Bază de date',
};

export const environmentLabels: Record<Environment, string> = {
  PRODUCTION: 'Producție',
  STAGING: 'Staging',
  DEVELOPMENT: 'Dezvoltare',
};

export const severityLabels: Record<Severity, string> = {
  CRITICAL: 'Critică',
  HIGH: 'Ridicată',
  MEDIUM: 'Medie',
  LOW: 'Scăzută',
};

export const violationStatusLabels: Record<ViolationStatus, string> = {
  OPEN: 'Deschisă',
  UNDER_REVIEW: 'În analiză',
  RESOLVED: 'Rezolvată',
  RISK_ACCEPTED: 'Risc acceptat',
};

export const exceptionStatusLabels: Record<ExceptionStatus, string> = {
  PENDING: 'În așteptare',
  APPROVED: 'Aprobată',
  REJECTED: 'Respinsă',
};

export const obligationLabels: Record<ObligationLevel, string> = {
  MANDATORY: 'Obligatoriu',
  RECOMMENDED: 'Recomandat',
};

export const ruleLabels: Record<RuleAttribute, string> = {
  encryptionEnabled: 'Criptare activă',
  publicAccess: 'Acces public',
  openPorts: 'Porturi permise',
};

const actionLabels: Record<string, string> = {
  RESOURCE_CREATED: 'Resursă adăugată',
  RESOURCE_UPDATED: 'Resursă modificată',
  RESOURCE_DELETED: 'Resursă ștearsă',
  FRAMEWORK_CREATED: 'Cadru definit',
  POLICY_CREATED: 'Politică definită',
  POLICY_ASSIGNED: 'Politică asociată',
  ASSESSMENT_COMPLETED: 'Evaluare rulată',
  VIOLATION_CREATED: 'Încălcare detectată',
  VIOLATION_REVIEW_STARTED: 'Analiză începută',
  VIOLATION_RESOLVED: 'Încălcare rezolvată',
  EXCEPTION_REQUESTED: 'Excepție cerută',
  EXCEPTION_APPROVED: 'Excepție aprobată',
  EXCEPTION_REJECTED: 'Excepție respinsă',
};

const entityLabels: Record<string, string> = {
  CloudResource: 'Resursă',
  ComplianceViolation: 'Încălcare',
  RegulatoryFramework: 'Cadru',
  SecurityPolicy: 'Politică',
  Assessment: 'Evaluare',
};

export const actionLabel = (action: string) => actionLabels[action] ?? action;
export const entityLabel = (type: string) => entityLabels[type] ?? type;

export const yesNo = (value: boolean) => (value ? 'Da' : 'Nu');

/** Valoarea așteptată a unei politici, pe înțelesul utilizatorului. */
export const expectedValueLabel = (value: string) =>
  value === 'true' ? 'Da' : value === 'false' ? 'Nu' : value;

const dateTime = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: 'short' });
const date = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium' });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
/** Data fără oră (yyyy-MM-dd) se citește în fusul local, ca să nu se mute cu o zi. */
export const formatDate = (iso: string) => date.format(new Date(`${iso}T00:00:00`));

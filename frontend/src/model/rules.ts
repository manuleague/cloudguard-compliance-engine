import type {
  CloudProvider, Environment, FrameworkWriteDto, NewUserDto, PolicyWriteDto, ResourceDto, ResourceType,
  ResourceWriteDto, UserDto, ViolationDto,
} from './dto';

/*
 * Regulile din backend repetate pe client doar ca ajutor pentru utilizator:
 * ascund acțiunile nepermise și arată erorile înainte de trimitere. Backendul verifică din nou totul.
 */

// --- Cine ce poate face ---

export const isOfficer = (user: UserDto) => user.role === 'SECURITY_OFFICER';
export const canReadAudit = (user: UserDto) => user.role === 'AUDITOR' || isOfficer(user);
export const canCreateResource = (user: UserDto) => user.role === 'RESOURCE_OWNER' && user.teamId !== undefined;
export const ownsResource = (user: UserDto, resource: ResourceDto) =>
  canCreateResource(user) && user.teamId === resource.teamId;

export interface ViolationActions {
  startReview: boolean;
  resolve: boolean;
  requestException: boolean;
  decideException: boolean;
}

/** Acțiunile posibile pentru o încălcare: regula A2 (statusuri), A3 (aprobarea) și echipa resursei. */
export function violationActions(user: UserDto, violation: ViolationDto, resource: ResourceDto): ViolationActions {
  const owner = ownsResource(user, resource);
  const inReview = violation.status === 'UNDER_REVIEW';
  const pending = violation.riskException?.status === 'PENDING';
  return {
    startReview: violation.status === 'OPEN' && (owner || isOfficer(user)),
    resolve: inReview && owner && !pending,
    requestException: inReview && owner && violation.riskException === undefined,
    decideException: inReview && pending && isOfficer(user) && violation.assignedTo !== user.username,
  };
}

export const isOverdue = (violation: ViolationDto, now = new Date()) =>
  violation.active && new Date(violation.slaDueAt) < now;

// --- Validarea formularelor ---

/** „22, 443” devine [22, 443]; null dacă textul conține altceva decât porturi valide. */
export function parsePorts(text: string): number[] | null {
  const parts = text.split(',').map((part) => part.trim()).filter((part) => part !== '');
  const ports = parts.map((part) => (/^\d{1,5}$/.test(part) ? Number(part) : NaN));
  if (ports.some((port) => !(port >= 1 && port <= 65535))) return null;
  return [...new Set(ports)].sort((a, b) => a - b);
}

export type Errors<T> = Partial<Record<keyof T, string>>;

/** Starea formularului de resursă: porturile sunt text cât timp utilizatorul scrie. */
export interface ResourceForm {
  externalId: string;
  name: string;
  type: ResourceType;
  environment: Environment;
  provider: CloudProvider;
  encryptionEnabled: boolean;
  publicAccess: boolean;
  openPorts: string;
}

export const emptyResourceForm: ResourceForm = {
  externalId: '', name: '', type: 'VIRTUAL_MACHINE', environment: 'DEVELOPMENT', provider: 'AWS',
  encryptionEnabled: true, publicAccess: false, openPorts: '',
};

export const toResourceForm = (resource: ResourceDto): ResourceForm => ({
  externalId: resource.externalId,
  name: resource.name,
  type: resource.resourceType,
  environment: resource.environment,
  provider: resource.provider,
  encryptionEnabled: resource.configuration.encryptionEnabled,
  publicAccess: resource.configuration.publicAccess,
  openPorts: resource.configuration.openPorts.join(', '),
});

export const toResourceWrite = (form: ResourceForm): ResourceWriteDto => ({
  externalId: form.externalId.trim(),
  name: form.name.trim(),
  type: form.type,
  environment: form.environment,
  provider: form.provider,
  configuration: {
    encryptionEnabled: form.encryptionEnabled,
    publicAccess: form.publicAccess,
    openPorts: parsePorts(form.openPorts) ?? [],
  },
});

export function validateResource(form: ResourceForm): Errors<ResourceForm> {
  const errors: Errors<ResourceForm> = {};
  const name = form.name.trim();
  if (!form.externalId.trim()) errors.externalId = 'ID-ul extern al resursei este obligatoriu';
  if (name.length < 3 || name.length > 100) errors.name = 'Numele resursei trebuie să aibă între 3 și 100 de caractere';
  if (parsePorts(form.openPorts) === null) errors.openPorts = 'Scrie porturi între 1 și 65535, separate prin virgulă';
  return errors;
}

export function validateFramework(form: FrameworkWriteDto): Errors<FrameworkWriteDto> {
  const errors: Errors<FrameworkWriteDto> = {};
  const code = form.code.trim();
  if (!code || code.length > 20) errors.code = 'Codul cadrului este obligatoriu și are cel mult 20 de caractere';
  if (!form.name.trim()) errors.name = 'Denumirea cadrului este obligatorie';
  return errors;
}

export function validatePolicy(form: PolicyWriteDto): Errors<PolicyWriteDto> {
  const errors: Errors<PolicyWriteDto> = {};
  if (!/^[A-Z0-9]+-[A-Z]+-\d{3}$/.test(form.code.trim())) {
    errors.code = 'Codul politicii trebuie să aibă formatul CADRU-DOMENIU-NNN (ex. NIS2-ENC-001)';
  }
  if (!form.title.trim()) errors.title = 'Titlul politicii este obligatoriu';
  if (form.ruleAttribute === 'openPorts' && !parsePorts(form.expectedValue)?.length) {
    errors.expectedValue = 'Scrie porturile permise, separate prin virgulă (ex. 443)';
  }
  return errors;
}

export function validateUser(form: NewUserDto): Errors<NewUserDto> {
  const errors: Errors<NewUserDto> = {};
  // Numele ajunge în antetul HTTP X-User, care nu acceptă diacritice.
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(form.username.trim())) {
    errors.username = 'Numele are între 3 și 50 de caractere: litere fără diacritice, cifre, punct, liniuță';
  }
  if (!/^\S+@\S+$/.test(form.email.trim())) errors.email = 'Adresa de e-mail nu este validă';
  if (form.role === 'RESOURCE_OWNER' && form.teamId === null) {
    errors.teamId = 'Un administrator de resurse trebuie să facă parte dintr-o echipă';
  }
  return errors;
}

export const MIN_JUSTIFICATION = 20;

export const validateJustification = (text: string) => {
  const length = text.trim().length;
  if (length < MIN_JUSTIFICATION) return 'Justificarea trebuie să aibă minimum 20 de caractere';
  return length > 1000 ? 'Justificarea poate avea maximum 1000 de caractere' : undefined;
};

/** Data locală + n zile, în formatul yyyy-MM-dd cerut de API și de <input type="date">. */
export function isoDateInDays(days: number, from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

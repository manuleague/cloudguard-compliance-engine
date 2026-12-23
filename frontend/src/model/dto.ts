/**
 * Modelul DTO de pe client: forma JSON a resurselor REST din backend (Sprint 4).
 * Câmpurile opționale lipsesc din răspuns când sunt null în backend.
 */

export const USER_ROLES = ['SECURITY_OFFICER', 'RESOURCE_OWNER', 'AUDITOR'] as const;
export const RESOURCE_TYPES = ['VIRTUAL_MACHINE', 'STORAGE_BUCKET', 'DATABASE'] as const;
export const ENVIRONMENTS = ['PRODUCTION', 'STAGING', 'DEVELOPMENT'] as const;
export const PROVIDERS = ['AWS', 'AZURE', 'GCP'] as const;
export const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const;
export const VIOLATION_STATUSES = ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'RISK_ACCEPTED'] as const;
export const OBLIGATION_LEVELS = ['MANDATORY', 'RECOMMENDED'] as const;
export const RULE_ATTRIBUTES = ['encryptionEnabled', 'publicAccess', 'openPorts'] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type ResourceType = (typeof RESOURCE_TYPES)[number];
export type Environment = (typeof ENVIRONMENTS)[number];
export type CloudProvider = (typeof PROVIDERS)[number];
export type Severity = (typeof SEVERITIES)[number];
export type ViolationStatus = (typeof VIOLATION_STATUSES)[number];
export type ObligationLevel = (typeof OBLIGATION_LEVELS)[number];
export type RuleAttribute = (typeof RULE_ATTRIBUTES)[number];
export type ExceptionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface TeamDto {
  id: number;
  name: string;
}

export interface TeamComplianceDto {
  teamId: number;
  teamName: string;
  resourceCount: number;
  activeViolations: number;
  averageComplianceScore: number;
}

export interface UserDto {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  teamId?: number;
}

export interface NewUserDto {
  username: string;
  email: string;
  role: UserRole;
  teamId: number | null;
}

export interface ResourceConfigurationDto {
  encryptionEnabled: boolean;
  publicAccess: boolean;
  openPorts: number[];
}

export interface ResourceDto {
  id: number;
  externalId: string;
  name: string;
  resourceType: ResourceType;
  environment: Environment;
  provider: CloudProvider;
  configuration: ResourceConfigurationDto;
  teamId: number;
  policyCodes: string[];
  complianceScore: number;
}

/** Corpul pentru POST/PUT /api/resources; tipul se numește „type” la scriere. */
export interface ResourceWriteDto {
  externalId: string;
  name: string;
  type: ResourceType;
  environment: Environment;
  provider: CloudProvider;
  configuration: ResourceConfigurationDto;
}

export interface ResourceFilter {
  environment?: Environment;
  provider?: CloudProvider;
  team?: string;
}

export interface PolicyWriteDto {
  code: string;
  title: string;
  ruleAttribute: RuleAttribute;
  expectedValue: string;
  applicableType: ResourceType;
  baseSeverity: Severity;
}

export interface PolicyDto extends PolicyWriteDto {
  id: number;
  frameworkCode: string;
}

export interface FrameworkWriteDto {
  code: string;
  name: string;
  obligationLevel: ObligationLevel;
}

export interface FrameworkDto extends FrameworkWriteDto {
  id: number;
  policies: PolicyDto[];
}

export interface RiskExceptionDto {
  id: number;
  status: ExceptionStatus;
  justification: string;
  validUntil: string;
  decidedBy?: string;
}

export interface ViolationDto {
  id: number;
  resourceId: number;
  resourceName: string;
  policyCode: string;
  severity: Severity;
  status: ViolationStatus;
  active: boolean;
  assignedTo?: string;
  detectedAt: string;
  slaDueAt: string;
  resolvedAt?: string;
  timeToResolveHours: number;
  resolution?: string;
  riskException?: RiskExceptionDto;
}

export interface ViolationFilter {
  status?: ViolationStatus;
  severity?: Severity;
}

export interface AssessmentDto {
  resourcesChecked: number;
  checksPerformed: number;
  newViolationCount: number;
  newViolations: ViolationDto[];
}

export interface AuditEntryDto {
  id: number;
  occurredAt: string;
  action: string;
  entityType: string;
  entityId?: number;
  username: string;
  ipAddress?: string;
}

/** Corpul unui răspuns de eroare (ApiError din backend). */
export interface ApiErrorDto {
  status: number;
  error: string;
  message: string;
  errors?: string[];
  path: string;
}

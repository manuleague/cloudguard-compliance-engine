import type {
  AssessmentDto, AuditEntryDto, FrameworkDto, FrameworkWriteDto, NewUserDto, PolicyDto, PolicyWriteDto, ResourceDto,
  ResourceFilter, ResourceType, ResourceWriteDto, TeamComplianceDto, TeamDto, UserDto, ViolationDto, ViolationFilter,
} from '../model/dto';
import { HttpClient } from './httpClient';

/* Câte un consumator pentru fiecare controller REST din backend. */

const seg = encodeURIComponent;

export class ResourceConsumer {
  constructor(private readonly http: HttpClient) {}
  findAll = (filter: ResourceFilter = {}) => this.http.get<ResourceDto[]>('/resources', { ...filter });
  findById = (id: number) => this.http.get<ResourceDto>(`/resources/${id}`);
  violationsOf = (id: number) => this.http.get<ViolationDto[]>(`/resources/${id}/violations`);
  create = (data: ResourceWriteDto) => this.http.post<ResourceDto>('/resources', data);
  update = (id: number, data: ResourceWriteDto) => this.http.put<ResourceDto>(`/resources/${id}`, data);
  remove = (id: number) => this.http.delete(`/resources/${id}`);
  assignPolicy = (id: number, code: string) => this.http.put<ResourceDto>(`/resources/${id}/policies/${seg(code)}`);
}

export class ViolationConsumer {
  constructor(private readonly http: HttpClient) {}
  findAll = (filter: ViolationFilter = {}) => this.http.get<ViolationDto[]>('/violations', { ...filter });
  findById = (id: number) => this.http.get<ViolationDto>(`/violations/${id}`);
  findOverdue = () => this.http.get<ViolationDto[]>('/violations/overdue');
  startReview = (id: number) => this.http.post<ViolationDto>(`/violations/${id}/review`);
  resolve = (id: number, justification: string) =>
    this.http.post<ViolationDto>(`/violations/${id}/resolve`, { justification });
  requestException = (id: number, justification: string, validUntil: string) =>
    this.http.post<ViolationDto>(`/violations/${id}/risk-exception`, { justification, validUntil });
  approveException = (id: number) => this.http.post<ViolationDto>(`/violations/${id}/risk-exception/approve`);
  rejectException = (id: number) => this.http.post<ViolationDto>(`/violations/${id}/risk-exception/reject`);
}

export class AssessmentConsumer {
  constructor(private readonly http: HttpClient) {}
  run = () => this.http.post<AssessmentDto>('/assessments');
}

export class FrameworkConsumer {
  constructor(private readonly http: HttpClient) {}
  findAll = () => this.http.get<FrameworkDto[]>('/frameworks');
  create = (data: FrameworkWriteDto) => this.http.post<FrameworkDto>('/frameworks', data);
  addPolicy = (code: string, data: PolicyWriteDto) =>
    this.http.post<PolicyDto>(`/frameworks/${seg(code)}/policies`, data);
}

export class PolicyConsumer {
  constructor(private readonly http: HttpClient) {}
  findAll = (type?: ResourceType) => this.http.get<PolicyDto[]>('/policies', { type });
  findByCode = (code: string) => this.http.get<PolicyDto>(`/policies/${seg(code)}`);
}

export class TeamConsumer {
  constructor(private readonly http: HttpClient) {}
  findAll = () => this.http.get<TeamDto[]>('/teams');
  compliance = () => this.http.get<TeamComplianceDto[]>('/teams/compliance');
  create = (name: string) => this.http.post<TeamDto>('/teams', { name });
}

export class UserConsumer {
  constructor(private readonly http: HttpClient) {}
  findAll = () => this.http.get<UserDto[]>('/users');
  me = () => this.http.get<UserDto>('/users/me');
  create = (data: NewUserDto) => this.http.post<UserDto>('/users', data);
}

export class AuditConsumer {
  constructor(private readonly http: HttpClient) {}
  findAll = () => this.http.get<AuditEntryDto[]>('/audit');
  historyOf = (entityType: string, id: number) =>
    this.http.get<AuditEntryDto[]>(`/audit/${seg(entityType)}/${id}`);
}

/** Toți consumatorii, cu aceeași identitate în antetul X-User. */
export function createApi(username?: string) {
  const http = new HttpClient(username);
  return {
    resources: new ResourceConsumer(http),
    violations: new ViolationConsumer(http),
    assessments: new AssessmentConsumer(http),
    frameworks: new FrameworkConsumer(http),
    policies: new PolicyConsumer(http),
    teams: new TeamConsumer(http),
    users: new UserConsumer(http),
    audit: new AuditConsumer(http),
  };
}

export type Api = ReturnType<typeof createApi>;

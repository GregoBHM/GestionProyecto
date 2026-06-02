import api from './client'
import type {
  User, Client, DevTeam, Methodology, Project, ProjectMember,
  Activity, ActivityEcm, Ticket, ImpactAnalysis, DevEvidence,
  QaObservation, AuditLog, PendingTask,
} from '../types'

// ── Auth ──────────────────────────────────────────────────────────
export const authApi = {
  login: async (email: string, password: string) => {
    const form = new FormData()
    form.append('username', email)
    form.append('password', password)
    return (await api.post<{ access_token: string }>('/auth/login', form)).data
  },
  me: async () => (await api.get<User>('/auth/me')).data,
}

// ── Admin ─────────────────────────────────────────────────────────
export const adminApi = {
  // Users
  listUsers: async () => (await api.get<User[]>('/admin/users')).data,
  createUser: async (data: object) => (await api.post<User>('/admin/users', data)).data,
  updateUser: async (id: number, data: object) => (await api.patch<User>(`/admin/users/${id}`, data)).data,
  toggleActive: async (id: number) => (await api.patch<User>(`/admin/users/${id}/toggle-active`)).data,
  toggleSysadmin: async (id: number) => (await api.patch<User>(`/admin/users/${id}/toggle-sysadmin`)).data,
  // Clients
  listClients: async () => (await api.get<Client[]>('/admin/clients')).data,
  createClient: async (data: object) => (await api.post<Client>('/admin/clients', data)).data,
  deleteClient: async (id: number) => api.delete(`/admin/clients/${id}`),
  // Teams
  listTeams: async () => (await api.get<DevTeam[]>('/admin/teams')).data,
  createTeam: async (data: object) => (await api.post<DevTeam>('/admin/teams', data)).data,
}

// ── Methodologies ─────────────────────────────────────────────────
export const methodologyApi = {
  list: async () => (await api.get<Methodology[]>('/methodologies')).data,
  get: async (id: number) => (await api.get<Methodology>(`/methodologies/${id}`)).data,
  create: async (data: object) => (await api.post<Methodology>('/methodologies', data)).data,
  addStage: async (mid: number, data: object) => api.post(`/methodologies/${mid}/stages`, data),
  addPhase: async (stageId: number, data: object) => api.post(`/methodologies/stages/${stageId}/phases`, data),
  addEcmDef: async (phaseId: number, data: object) => api.post(`/methodologies/phases/${phaseId}/ecm-defs`, data),
}

// ── Projects ──────────────────────────────────────────────────────
export const projectsApi = {
  list: async () => (await api.get<Project[]>('/projects')).data,
  get: async (id: number) => (await api.get<Project>(`/projects/${id}`)).data,
  create: async (data: object) => (await api.post<Project>('/projects', data)).data,
  update: async (id: number, data: object) => (await api.patch<Project>(`/projects/${id}`, data)).data,
  delete: async (id: number) => api.delete(`/projects/${id}`),
  // Members
  listMembers: async (id: number) => (await api.get<ProjectMember[]>(`/projects/${id}/members`)).data,
  addMember: async (id: number, data: object) => (await api.post<ProjectMember>(`/projects/${id}/members`, data)).data,
  removeMember: async (id: number, userId: number) => api.delete(`/projects/${id}/members/${userId}`),
  // Activities
  listActivities: async (id: number) => (await api.get<Activity[]>(`/projects/${id}/activities`)).data,
  createActivity: async (id: number, data: object) => (await api.post<Activity>(`/projects/${id}/activities`, data)).data,
  updateActivity: async (pid: number, aid: number, data: object) =>
    (await api.patch<Activity>(`/projects/${pid}/activities/${aid}`, data)).data,
  deleteActivity: async (pid: number, aid: number) => api.delete(`/projects/${pid}/activities/${aid}`),
  addEcm: async (pid: number, aid: number, data: object) =>
    (await api.post<ActivityEcm>(`/projects/${pid}/activities/${aid}/ecms`, data)).data,
  reportProgress: async (pid: number, aid: number, data: object) =>
    api.post(`/projects/${pid}/activities/${aid}/progress`, data),
  // Tickets del proyecto
  listTickets: async (id: number) => (await api.get<Ticket[]>(`/projects/${id}/tickets`)).data,
  createTicket: async (id: number, data: object) => (await api.post<Ticket>(`/projects/${id}/tickets`, data)).data,
}

// ── Tickets ───────────────────────────────────────────────────────
export const ticketsApi = {
  get: async (id: number) => (await api.get<Ticket>(`/tickets/${id}`)).data,
  getAudit: async (id: number) => (await api.get<AuditLog[]>(`/tickets/${id}/audit`)).data,
  getImpact: async (id: number) => (await api.get<ImpactAnalysis>(`/tickets/${id}/impact`)).data,
  getEvidences: async (id: number) => (await api.get<DevEvidence[]>(`/tickets/${id}/evidences`)).data,
  getQaObs: async (id: number) => (await api.get<QaObservation[]>(`/tickets/${id}/qa-observations`)).data,
  myTasks: async () => (await api.get<PendingTask[]>('/me/tasks')).data,
  // Workflow
  submit: (id: number, comment?: string) => api.post<Ticket>(`/tickets/${id}/submit`, { comment }),
  directorReview: (id: number, approved: boolean, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/director-review`, { approved, comment }),
  cmOficializar: (id: number, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/cm-oficializar`, { comment }),
  submitImpact: (id: number, data: object) =>
    api.post<Ticket>(`/tickets/${id}/submit-impact`, data),
  ccbReview: (id: number, approved: boolean, fast_track: boolean, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/ccb-review`, { approved, fast_track, comment }),
  assignDevs: (id: number, developer_ids: number[], comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/assign-devs`, { developer_ids, comment }),
  requestMerge: (id: number, data: object) =>
    api.post<Ticket>(`/tickets/${id}/request-merge`, data),
  mergeReview: (id: number, approved: boolean, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/merge-review`, { approved, comment }),
  qaApprove: (id: number, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/qa-approve`, { comment }),
  qaReject: (id: number, observation_text: string) =>
    api.post<Ticket>(`/tickets/${id}/qa-reject`, { observation_text }),
  deploy: (id: number, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/deploy`, { comment }),
  uatSign: (id: number, approved: boolean, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/uat-sign`, { approved, comment }),
  close: (id: number, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/close`, { comment }),
  escalate: (id: number, priority: string, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/escalate-priority`, { priority, comment }),
  archive: (id: number, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/archive`, { comment }),
  hotfix: (id: number, comment?: string) =>
    api.post<Ticket>(`/tickets/${id}/hotfix`, { comment }),
}

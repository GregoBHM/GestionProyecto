// Tipos TypeScript alineados al nuevo modelo SCM

export type ProjectRole = 'SOLICITANTE' | 'DIRECTOR' | 'LIDER_TECNICO' | 'CM' | 'CCB' | 'DEV' | 'QA'
export type ProjectState = 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ARCHIVED'
export type EcmType = 'DOCUMENT' | 'DIAGRAM' | 'CODE' | 'TEST' | 'OTHER'
export type EcmStatus = 'PENDING' | 'IN_PROGRESS' | 'REVIEW' | 'APPROVED'
export type TicketPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL'
export type TicketState =
  | 'DRAFT' | 'PENDING_DIRECTOR' | 'OFICIALIZADO' | 'EN_ANALISIS'
  | 'PENDING_CCB' | 'FAST_TRACK' | 'DESARROLLO' | 'PENDING_MERGE'
  | 'STAGING_QA' | 'LISTO_DEPLOY' | 'PRODUCCION' | 'CONFORMIDAD_FIRMADA'
  | 'CERRADO' | 'RECHAZADO' | 'ARCHIVADO' | 'HOTFIX'

export interface User {
  id: number
  email: string
  full_name: string
  phone: string | null
  is_sysadmin: boolean
  is_active: boolean
  client_id: number | null
  team_id: number | null
  created_at: string
}

export interface Client {
  id: number
  name: string
  contact_email: string | null
  phone: string | null
  created_at: string
}

export interface DevTeam {
  id: number
  name: string
  description: string | null
  created_at: string
}

export interface EcmDef {
  id: number
  name: string
  type: EcmType
  description: string | null
  is_mandatory: boolean
}

export interface Phase {
  id: number
  name: string
  order_index: number
  ecm_defs: EcmDef[]
}

export interface Stage {
  id: number
  name: string
  order_index: number
  phases: Phase[]
}

export interface Methodology {
  id: number
  name: string
  description: string | null
  is_active: boolean
  created_at: string
  stages?: Stage[]
}

export interface Project {
  id: number
  name: string
  description: string | null
  state: ProjectState
  methodology_id: number | null
  client_id: number | null
  dev_team_id: number | null
  start_date: string | null
  estimated_end_date: string | null
  created_at: string
  updated_at: string | null
}

export interface ProjectMember {
  id: number
  user_id: number
  project_id: number
  role: ProjectRole
  assigned_at: string
  user?: User
}

export interface ActivityEcm {
  id: number
  activity_id: number
  ecm_def_id: number | null
  name: string
  type: EcmType
  status: EcmStatus
  file_url: string | null
  version: string | null
  notes: string | null
  updated_at: string | null
}

export interface Activity {
  id: number
  project_id: number
  phase_id: number | null
  name: string
  description: string | null
  start_date: string | null
  end_date: string | null
  estimated_hours: number
  progress_percentage: number
  assigned_user_id: number | null
  created_at: string
  ecms: ActivityEcm[]
}

export interface Ticket {
  id: number
  project_id: number
  requester_id: number
  activity_ecm_id: number | null
  title: string
  description: string
  justification: string | null
  state: TicketState
  priority: TicketPriority
  created_at: string
  updated_at: string | null
}

export interface ImpactAnalysis {
  id: number
  ticket_id: number
  tech_lead_id: number
  estimated_hours: number | null
  estimated_cost: string | null
  cost_center: string | null
  technical_risks: string | null
  affected_modules: string | null
  submitted_at: string
}

export interface DevEvidence {
  id: number
  ticket_id: number
  dev_id: number
  git_branch_url: string | null
  pull_request_url: string | null
  notes: string | null
  submitted_at: string
}

export interface QaObservation {
  id: number
  ticket_id: number
  qa_id: number
  observation_text: string
  status: 'OPEN' | 'RESOLVED'
  created_at: string
  resolved_at: string | null
}

export interface AuditLog {
  id: number
  ticket_id: number
  actor_id: number
  action: string
  from_state: TicketState | null
  to_state: TicketState | null
  comment: string | null
  timestamp: string
}

export interface PendingTask {
  ticket_id: number
  ticket_title: string
  project_id: number
  project_name: string
  state: TicketState
  priority: TicketPriority
  role_required: ProjectRole
}

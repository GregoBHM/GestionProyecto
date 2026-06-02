from datetime import datetime, date
from typing import Optional, List
from pydantic import BaseModel, EmailStr


# ─── Auth ────────────────────────────────────

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ─── Users ───────────────────────────────────

class UserCreate(BaseModel):
    email: EmailStr
    full_name: str
    password: str
    phone: Optional[str] = None
    is_sysadmin: bool = False
    client_id: Optional[int] = None
    team_id: Optional[int] = None


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    phone: Optional[str]
    is_sysadmin: bool
    is_active: bool
    client_id: Optional[int]
    team_id: Optional[int]
    created_at: datetime

    model_config = {"from_attributes": True}


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    client_id: Optional[int] = None
    team_id: Optional[int] = None


# ─── Clients ─────────────────────────────────

class ClientCreate(BaseModel):
    name: str
    contact_email: Optional[EmailStr] = None
    phone: Optional[str] = None


class ClientOut(BaseModel):
    id: int
    name: str
    contact_email: Optional[str]
    phone: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


# ─── DevTeams ────────────────────────────────

class DevTeamCreate(BaseModel):
    name: str
    description: Optional[str] = None


class DevTeamOut(BaseModel):
    id: int
    name: str
    description: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


# ─── Methodologies ───────────────────────────

class EcmDefCreate(BaseModel):
    name: str
    type: str
    description: Optional[str] = None
    is_mandatory: bool = True


class EcmDefOut(BaseModel):
    id: int
    name: str
    type: str
    description: Optional[str]
    is_mandatory: bool

    model_config = {"from_attributes": True}


class PhaseCreate(BaseModel):
    name: str
    order_index: int = 0
    ecm_defs: List[EcmDefCreate] = []


class PhaseOut(BaseModel):
    id: int
    name: str
    order_index: int
    ecm_defs: List[EcmDefOut] = []

    model_config = {"from_attributes": True}


class StageCreate(BaseModel):
    name: str
    order_index: int = 0
    phases: List[PhaseCreate] = []


class StageOut(BaseModel):
    id: int
    name: str
    order_index: int
    phases: List[PhaseOut] = []

    model_config = {"from_attributes": True}


class MethodologyCreate(BaseModel):
    name: str
    description: Optional[str] = None


class MethodologyOut(BaseModel):
    id: int
    name: str
    description: Optional[str]
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class MethodologyDetailOut(MethodologyOut):
    stages: List[StageOut] = []


# ─── Projects ────────────────────────────────

class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None
    methodology_id: Optional[int] = None
    client_id: Optional[int] = None
    dev_team_id: Optional[int] = None
    start_date: Optional[date] = None
    estimated_end_date: Optional[date] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    methodology_id: Optional[int] = None
    client_id: Optional[int] = None
    dev_team_id: Optional[int] = None
    state: Optional[str] = None
    start_date: Optional[date] = None
    estimated_end_date: Optional[date] = None


class ProjectOut(BaseModel):
    id: int
    name: str
    description: Optional[str]
    state: str
    methodology_id: Optional[int]
    client_id: Optional[int]
    dev_team_id: Optional[int]
    start_date: Optional[date]
    estimated_end_date: Optional[date]
    created_at: datetime
    updated_at: Optional[datetime]

    model_config = {"from_attributes": True}


class MemberAdd(BaseModel):
    user_id: int
    role: str


class MemberOut(BaseModel):
    id: int
    user_id: int
    project_id: int
    role: str
    assigned_at: datetime
    user: Optional[UserOut] = None

    model_config = {"from_attributes": True}


# ─── Schedule ────────────────────────────────

class ActivityEcmCreate(BaseModel):
    ecm_def_id: Optional[int] = None
    name: str
    type: str
    notes: Optional[str] = None


class ActivityEcmOut(BaseModel):
    id: int
    activity_id: int
    ecm_def_id: Optional[int]
    name: str
    type: str
    status: str
    file_url: Optional[str]
    version: Optional[str]
    notes: Optional[str]
    updated_at: Optional[datetime]

    model_config = {"from_attributes": True}


class ActivityCreate(BaseModel):
    name: str
    description: Optional[str] = None
    phase_id: Optional[int] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    estimated_hours: float = 0
    assigned_user_id: Optional[int] = None
    ecms: List[ActivityEcmCreate] = []


class ActivityUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    phase_id: Optional[int] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    estimated_hours: Optional[float] = None
    progress_percentage: Optional[float] = None
    assigned_user_id: Optional[int] = None


class ActivityOut(BaseModel):
    id: int
    project_id: int
    phase_id: Optional[int]
    name: str
    description: Optional[str]
    start_date: Optional[date]
    end_date: Optional[date]
    estimated_hours: float
    progress_percentage: float
    assigned_user_id: Optional[int]
    created_at: datetime
    ecms: List[ActivityEcmOut] = []

    model_config = {"from_attributes": True}


class ProgressReportCreate(BaseModel):
    reported_percentage: float
    comment: Optional[str] = None


class ProgressReportOut(BaseModel):
    id: int
    activity_id: int
    reporter_id: int
    reported_percentage: float
    comment: Optional[str]
    timestamp: datetime

    model_config = {"from_attributes": True}


# ─── Tickets ─────────────────────────────────

class TicketCreate(BaseModel):
    title: str
    description: str
    change_type: str
    justification: Optional[str] = None
    activity_ecm_id: Optional[int] = None
    priority: str = "NORMAL"


class TicketOut(BaseModel):
    id: int
    project_id: int
    requester_id: int
    activity_ecm_id: Optional[int]
    title: str
    description: str
    justification: Optional[str]
    change_type: str
    state: str
    priority: str
    created_at: datetime
    updated_at: Optional[datetime]
    impact: Optional['ImpactAnalysisOut'] = None

    model_config = {"from_attributes": True}


class ImpactAnalysisCreate(BaseModel):
    estimated_hours: Optional[float] = None
    estimated_cost: Optional[str] = None
    cost_center: Optional[str] = None
    technical_risks: Optional[str] = None
    affected_modules: Optional[str] = None
    tags: Optional[str] = None
    comment: Optional[str] = None


class ImpactAnalysisOut(BaseModel):
    id: int
    ticket_id: int
    tech_lead_id: int
    estimated_hours: Optional[float]
    estimated_cost: Optional[str]
    cost_center: Optional[str]
    technical_risks: Optional[str]
    affected_modules: Optional[str]
    tags: Optional[str]
    submitted_at: datetime

    model_config = {"from_attributes": True}


class DevEvidenceCreate(BaseModel):
    git_branch_url: Optional[str] = None
    pull_request_url: Optional[str] = None
    notes: Optional[str] = None


class DevEvidenceOut(BaseModel):
    id: int
    ticket_id: int
    dev_id: int
    git_branch_url: Optional[str]
    pull_request_url: Optional[str]
    notes: Optional[str]
    submitted_at: datetime

    model_config = {"from_attributes": True}


class QaObservationCreate(BaseModel):
    observation_text: str


class QaObservationOut(BaseModel):
    id: int
    ticket_id: int
    qa_id: int
    observation_text: str
    status: str
    created_at: datetime
    resolved_at: Optional[datetime]

    model_config = {"from_attributes": True}


class AuditLogOut(BaseModel):
    id: int
    ticket_id: int
    actor_id: int
    action: str
    from_state: Optional[str]
    to_state: Optional[str]
    comment: Optional[str]
    timestamp: datetime

    model_config = {"from_attributes": True}


# ─── Workflow Actions ─────────────────────────

class WorkflowComment(BaseModel):
    comment: Optional[str] = None


class DirectorReview(BaseModel):
    approved: bool
    comment: Optional[str] = None


class CcbReview(BaseModel):
    approved: bool
    fast_track: bool = False
    comment: Optional[str] = None


class MergeReview(BaseModel):
    approved: bool
    comment: Optional[str] = None


class UatSign(BaseModel):
    approved: bool
    comment: Optional[str] = None


class AssignDevs(BaseModel):
    developer_ids: List[int]
    comment: Optional[str] = None


class EscalatePriority(BaseModel):
    priority: str
    comment: Optional[str] = None


# ─── Tasks / Dashboard ───────────────────────

class PendingTask(BaseModel):
    ticket_id: int
    ticket_title: str
    project_id: int
    project_name: str
    state: str
    priority: str
    role_required: str

    model_config = {"from_attributes": True}

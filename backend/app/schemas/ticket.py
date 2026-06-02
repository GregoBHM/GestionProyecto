from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List
from app.db.models import TicketState, TicketPriority, AuditAction, DocumentType


class TicketCreate(BaseModel):
    title: str
    description: str
    justification: str | None = None


class TicketOut(BaseModel):
    id: int
    project_id: int
    requester_id: int
    title: str
    description: str
    state: TicketState
    priority: TicketPriority
    estimated_hours: int | None
    estimated_cost: str | None
    cost_assignee: str | None
    created_at: datetime
    updated_at: datetime | None

    model_config = {"from_attributes": True}


class WorkflowAction(BaseModel):
    comment: str | None = None


class ViabilityAction(WorkflowAction):
    approved: bool


class TechnicalProposalAction(BaseModel):
    estimated_hours: int
    estimated_cost: str
    comment: str | None = None


class CostAssignmentAction(WorkflowAction):
    cost_assignee: str
    is_critical: bool = False


class AssignDevAction(BaseModel):
    developer_ids: List[int]
    comment: str | None = None


class PriorityAction(BaseModel):
    priority: TicketPriority
    comment: str | None = None


class AuditLogOut(BaseModel):
    id: int
    ticket_id: int
    actor_id: int
    action: AuditAction
    from_state: TicketState | None
    to_state: TicketState | None
    comment: str | None
    timestamp: datetime

    model_config = {"from_attributes": True}


class DocumentOut(BaseModel):
    id: int
    ticket_id: int
    uploader_id: int
    document_type: DocumentType
    file_name: str
    file_url: str
    uploaded_at: datetime

    model_config = {"from_attributes": True}


class PendingTask(BaseModel):
    ticket_id: int
    ticket_title: str
    project_id: int
    project_name: str
    state: TicketState
    priority: TicketPriority
    role_required: str

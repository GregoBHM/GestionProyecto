from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.db import models
from app.core.security import get_current_user
from app.schemas.ticket import (
    TicketOut, WorkflowAction, ViabilityAction,
    TechnicalProposalAction, CostAssignmentAction,
    AssignDevAction, PriorityAction,
)
from app.services import workflow_service
from app.services.ticket_service import get_ticket_or_404

router = APIRouter(prefix="/api/tickets", tags=["Workflow"])


@router.post("/{ticket_id}/submit", response_model=TicketOut)
def submit(
    ticket_id: int,
    body: WorkflowAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """SOLICITANTE envía el ticket al director."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.submit_ticket(db, ticket, current_user, body.comment)


@router.post("/{ticket_id}/director-review", response_model=TicketOut)
def director_review(
    ticket_id: int,
    body: ViabilityAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """DIRECTOR aprueba o rechaza."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.director_review(db, ticket, current_user, body.approved, body.comment)


@router.post("/{ticket_id}/oficializar", response_model=TicketOut)
def oficializar(
    ticket_id: int,
    body: WorkflowAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """GESTOR_CONFIG inicia el análisis."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.oficializar(db, ticket, current_user, body.comment)


@router.post("/{ticket_id}/technical-proposal", response_model=TicketOut)
def technical_proposal(
    ticket_id: int,
    body: TechnicalProposalAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """LIDER_TECNICO emite propuesta técnica."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.emit_technical_proposal(
        db, ticket, current_user,
        body.estimated_hours, body.estimated_cost, body.comment,
    )


@router.post("/{ticket_id}/ccb-review", response_model=TicketOut)
def ccb_review(
    ticket_id: int,
    body: CostAssignmentAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """CCB aprueba (normal o fast-track) o rechaza."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.ccb_review(
        db, ticket, current_user,
        approved=True,
        is_fast_track=body.is_critical,
        cost_assignee=body.cost_assignee,
        comment=body.comment,
    )


@router.post("/{ticket_id}/ccb-reject", response_model=TicketOut)
def ccb_reject(
    ticket_id: int,
    body: WorkflowAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """CCB rechaza el ticket."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.ccb_review(db, ticket, current_user, approved=False, comment=body.comment)


@router.post("/{ticket_id}/assign-devs", response_model=TicketOut)
def assign_devs(
    ticket_id: int,
    body: AssignDevAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """LIDER_TECNICO asigna desarrolladores."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.assign_developers(db, ticket, current_user, body.developer_ids, body.comment)


@router.post("/{ticket_id}/request-merge", response_model=TicketOut)
def request_merge(
    ticket_id: int,
    body: WorkflowAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """DEV solicita revisión de merge."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.request_merge(db, ticket, current_user, body.comment)


@router.post("/{ticket_id}/merge-review", response_model=TicketOut)
def merge_review(
    ticket_id: int,
    body: ViabilityAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """LIDER_TECNICO aprueba o rechaza el merge."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.merge_review(db, ticket, current_user, body.approved, body.comment)


@router.post("/{ticket_id}/qa-review", response_model=TicketOut)
def qa_review(
    ticket_id: int,
    body: ViabilityAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """QA aprueba o rechaza en staging."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.qa_review(db, ticket, current_user, body.approved, body.comment)


@router.post("/{ticket_id}/deploy", response_model=TicketOut)
def deploy(
    ticket_id: int,
    body: WorkflowAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """GESTOR_CONFIG realiza el deploy a producción."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.deploy(db, ticket, current_user, body.comment)


@router.post("/{ticket_id}/uat-sign", response_model=TicketOut)
def uat_sign(
    ticket_id: int,
    body: ViabilityAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """SOLICITANTE firma conformidad UAT."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.uat_sign(db, ticket, current_user, body.approved, body.comment)


@router.post("/{ticket_id}/close", response_model=TicketOut)
def close_ticket(
    ticket_id: int,
    body: WorkflowAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """GESTOR_CONFIG cierra el ticket formalmente."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.close_ticket(db, ticket, current_user, body.comment)


@router.post("/{ticket_id}/escalate-priority", response_model=TicketOut)
def escalate_priority(
    ticket_id: int,
    body: PriorityAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """DIRECTOR o sysadmin escala la prioridad."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.escalate_priority(db, ticket, current_user, body.priority, body.comment)


@router.post("/{ticket_id}/archive", response_model=TicketOut)
def archive(
    ticket_id: int,
    body: WorkflowAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Solo sysadmin puede archivar."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.archive_ticket(db, ticket, current_user, body.comment)


@router.post("/{ticket_id}/hotfix", response_model=TicketOut)
def hotfix(
    ticket_id: int,
    body: WorkflowAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """DIRECTOR o sysadmin marca como HOTFIX."""
    ticket = get_ticket_or_404(db, ticket_id)
    return workflow_service.mark_hotfix(db, ticket, current_user, body.comment)

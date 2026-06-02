from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from app.db.session import get_db
from app.db import models
from app.schemas.all import (
    TicketOut, AuditLogOut, ImpactAnalysisCreate, ImpactAnalysisOut,
    DevEvidenceCreate, DevEvidenceOut, QaObservationCreate, QaObservationOut,
    WorkflowComment, DirectorReview, CcbReview, MergeReview, UatSign,
    AssignDevs, EscalatePriority, PendingTask,
)
from app.services import ticket_service
from app.core.security import get_current_user

router = APIRouter(prefix="/tickets", tags=["Tickets"])


# ─── Ticket detail ───────────────────────────

@router.get("/{ticket_id}", response_model=TicketOut)
def get_ticket(ticket_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    return ticket_service.get_ticket(db, ticket_id)


@router.get("/{ticket_id}/audit", response_model=List[AuditLogOut])
def get_audit(ticket_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    t = ticket_service.get_ticket(db, ticket_id)
    return t.audit_logs


@router.get("/{ticket_id}/impact", response_model=ImpactAnalysisOut)
def get_impact(ticket_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    t = ticket_service.get_ticket(db, ticket_id)
    if not t.impact:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Sin análisis de impacto")
    return t.impact


@router.get("/{ticket_id}/evidences", response_model=List[DevEvidenceOut])
def get_evidences(ticket_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    t = ticket_service.get_ticket(db, ticket_id)
    return t.dev_evidences


@router.get("/{ticket_id}/qa-observations", response_model=List[QaObservationOut])
def get_qa_obs(ticket_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    t = ticket_service.get_ticket(db, ticket_id)
    return t.qa_observations


# ─── My tasks ────────────────────────────────

tasks_router = APIRouter(prefix="/me", tags=["Me"])

@tasks_router.get("/tasks", response_model=List[PendingTask])
def my_tasks(db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.get_my_tasks(db, user)


# ─── Workflow endpoints ───────────────────────

@router.post("/{ticket_id}/submit", response_model=TicketOut)
def submit(ticket_id: int, data: WorkflowComment = WorkflowComment(),
           db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.submit(db, ticket_id, user, data)


@router.post("/{ticket_id}/director-review", response_model=TicketOut)
def director_review(ticket_id: int, data: DirectorReview,
                    db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.director_review(db, ticket_id, user, data)


@router.post("/{ticket_id}/cm-oficializar", response_model=TicketOut)
def cm_oficializar(ticket_id: int, data: WorkflowComment = WorkflowComment(),
                   db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.cm_oficializar(db, ticket_id, user, data)


@router.post("/{ticket_id}/submit-impact", response_model=TicketOut)
def submit_impact(ticket_id: int, data: ImpactAnalysisCreate,
                  db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.submit_impact(db, ticket_id, user, data)


@router.post("/{ticket_id}/ccb-review", response_model=TicketOut)
def ccb_review(ticket_id: int, data: CcbReview,
               db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.ccb_review(db, ticket_id, user, data)


@router.post("/{ticket_id}/assign-devs", response_model=TicketOut)
def assign_devs(ticket_id: int, data: AssignDevs,
                db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.assign_devs(db, ticket_id, user, data)


@router.post("/{ticket_id}/request-merge", response_model=TicketOut)
def request_merge(ticket_id: int, data: DevEvidenceCreate,
                  db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.request_merge(db, ticket_id, user, data)


@router.post("/{ticket_id}/merge-review", response_model=TicketOut)
def merge_review(ticket_id: int, data: MergeReview,
                 db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.merge_review(db, ticket_id, user, data)


@router.post("/{ticket_id}/qa-review", response_model=TicketOut)
def qa_review_endpoint(ticket_id: int, data: QaObservationCreate,
                       db: Session = Depends(get_db), user=Depends(get_current_user)):
    from pydantic import BaseModel
    class QaAction(BaseModel):
        approved: bool
        observation: str = None
        comment: str = None
    # Simple passthrough — use body field "approved"
    return ticket_service.qa_review(db, ticket_id, user,
                                    approved=data.observation_text == "APPROVE",
                                    observation=data.observation_text)


@router.post("/{ticket_id}/qa-approve", response_model=TicketOut)
def qa_approve(ticket_id: int, data: WorkflowComment = WorkflowComment(),
               db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.qa_review(db, ticket_id, user, approved=True, comment=data.comment)


@router.post("/{ticket_id}/qa-reject", response_model=TicketOut)
def qa_reject(ticket_id: int, data: QaObservationCreate,
              db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.qa_review(db, ticket_id, user, approved=False,
                                    observation=data.observation_text)


@router.post("/{ticket_id}/deploy", response_model=TicketOut)
def deploy(ticket_id: int, data: WorkflowComment = WorkflowComment(),
           db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.deploy(db, ticket_id, user, data)


@router.post("/{ticket_id}/uat-sign", response_model=TicketOut)
def uat_sign(ticket_id: int, data: UatSign,
             db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.uat_sign(db, ticket_id, user, data)


@router.post("/{ticket_id}/close", response_model=TicketOut)
def close_ticket(ticket_id: int, data: WorkflowComment = WorkflowComment(),
                 db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.close_ticket(db, ticket_id, user, data)


@router.post("/{ticket_id}/escalate-priority", response_model=TicketOut)
def escalate(ticket_id: int, data: EscalatePriority,
             db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.escalate_priority(db, ticket_id, user, data)


@router.post("/{ticket_id}/archive", response_model=TicketOut)
def archive(ticket_id: int, data: WorkflowComment = WorkflowComment(),
            db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.archive_ticket(db, ticket_id, user, data)


@router.post("/{ticket_id}/hotfix", response_model=TicketOut)
def hotfix(ticket_id: int, data: WorkflowComment = WorkflowComment(),
           db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.hotfix(db, ticket_id, user, data)

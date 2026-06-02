from typing import List
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException, status
from app.db import models
from app.schemas.all import (
    TicketCreate, ImpactAnalysisCreate, DevEvidenceCreate,
    QaObservationCreate, AssignDevs, DirectorReview, CcbReview,
    MergeReview, UatSign, EscalatePriority, WorkflowComment, PendingTask,
)


STATE_ROLE_MAP = {
    models.TicketState.PENDING_DIRECTOR:    [models.ProjectRole.DIRECTOR],
    models.TicketState.OFICIALIZADO:        [models.ProjectRole.CM],
    models.TicketState.EN_ANALISIS:         [models.ProjectRole.LIDER_TECNICO],
    models.TicketState.PENDING_CCB:         [models.ProjectRole.CCB],
    models.TicketState.FAST_TRACK:          [models.ProjectRole.LIDER_TECNICO],
    models.TicketState.DESARROLLO:          [models.ProjectRole.DEV, models.ProjectRole.LIDER_TECNICO],
    models.TicketState.PENDING_MERGE:       [models.ProjectRole.LIDER_TECNICO],
    models.TicketState.STAGING_QA:          [models.ProjectRole.QA],
    models.TicketState.LISTO_DEPLOY:        [models.ProjectRole.CM],
    models.TicketState.PRODUCCION:          [models.ProjectRole.SOLICITANTE],
    models.TicketState.CONFORMIDAD_FIRMADA: [models.ProjectRole.CM],
}


def _get_ticket(db: Session, ticket_id: int) -> models.Ticket:
    t = db.query(models.Ticket).options(
        joinedload(models.Ticket.project),
        joinedload(models.Ticket.impact),
        joinedload(models.Ticket.assignments),
        joinedload(models.Ticket.dev_evidences),
        joinedload(models.Ticket.qa_observations),
        joinedload(models.Ticket.audit_logs),
    ).filter_by(id=ticket_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Ticket no encontrado")
    return t


def _get_membership(db: Session, project_id: int, user_id: int) -> models.ProjectMember:
    m = db.query(models.ProjectMember).filter_by(
        project_id=project_id, user_id=user_id
    ).first()
    return m


def _require_role(db: Session, ticket: models.Ticket, actor: models.User,
                  allowed_roles: List[models.ProjectRole]):
    if actor.is_sysadmin:
        return
    m = _get_membership(db, ticket.project_id, actor.id)
    if not m or m.role not in allowed_roles:
        raise HTTPException(status_code=403, detail="Sin permisos para esta acción")


def _require_state(ticket: models.Ticket, expected: models.TicketState):
    if ticket.state != expected:
        raise HTTPException(
            status_code=422,
            detail=f"Estado inválido. Se esperaba '{expected}', el ticket está en '{ticket.state}'"
        )


def _log(db: Session, ticket: models.Ticket, actor: models.User,
         action: models.AuditAction, to_state: models.TicketState = None, comment: str = None):
    entry = models.TicketAuditLog(
        ticket_id=ticket.id,
        actor_id=actor.id,
        action=action,
        from_state=ticket.state,
        to_state=to_state,
        comment=comment,
    )
    db.add(entry)
    if to_state:
        ticket.state = to_state


def _commit(db: Session, ticket: models.Ticket) -> models.Ticket:
    db.commit()
    db.refresh(ticket)
    return ticket


# ─── CRUD Básico ─────────────────────────────

def list_tickets(db: Session, project_id: int) -> List[models.Ticket]:
    return db.query(models.Ticket).filter_by(project_id=project_id).all()


def get_ticket(db: Session, ticket_id: int) -> models.Ticket:
    return _get_ticket(db, ticket_id)


def create_ticket(db: Session, project_id: int, requester: models.User,
                  data: TicketCreate) -> models.Ticket:
    m = _get_membership(db, project_id, requester.id)
    if not m and not requester.is_sysadmin:
        raise HTTPException(status_code=403, detail="No eres miembro de este proyecto")
    t = models.Ticket(
        project_id=project_id,
        requester_id=requester.id,
        title=data.title,
        description=data.description,
        justification=data.justification,
        change_type=data.change_type,
        activity_ecm_id=data.activity_ecm_id,
        priority=data.priority,
    )
    db.add(t)
    db.flush()
    db.add(models.TicketAuditLog(
        ticket_id=t.id, actor_id=requester.id,
        action=models.AuditAction.TICKET_CREATED,
        to_state=models.TicketState.DRAFT,
        comment="Ticket creado",
    ))
    db.commit()
    db.refresh(t)
    return t


def get_my_tasks(db: Session, user: models.User) -> List[PendingTask]:
    memberships = db.query(models.ProjectMember).filter_by(user_id=user.id).all()
    tasks = []
    for m in memberships:
        wanted_states = [state for state, roles in STATE_ROLE_MAP.items() if m.role in roles]
        tickets = db.query(models.Ticket).filter(
            models.Ticket.project_id == m.project_id,
            models.Ticket.state.in_(wanted_states),
        ).all()
        for t in tickets:
            tasks.append(PendingTask(
                ticket_id=t.id,
                ticket_title=t.title,
                project_id=t.project_id,
                project_name=m.project.name,
                state=t.state,
                priority=t.priority,
                role_required=m.role,
            ))
    return tasks


# ─── WORKFLOW ────────────────────────────────

def submit(db: Session, ticket_id: int, actor: models.User, data: WorkflowComment) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.DRAFT)
    _require_role(db, t, actor, [models.ProjectRole.SOLICITANTE])
    _log(db, t, actor, models.AuditAction.SUBMITTED, models.TicketState.PENDING_DIRECTOR, data.comment)
    return _commit(db, t)


def director_review(db: Session, ticket_id: int, actor: models.User, data: DirectorReview) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.PENDING_DIRECTOR)
    _require_role(db, t, actor, [models.ProjectRole.DIRECTOR])
    new_state = models.TicketState.OFICIALIZADO if data.approved else models.TicketState.RECHAZADO
    action = models.AuditAction.DIRECTOR_APPROVED if data.approved else models.AuditAction.DIRECTOR_REJECTED
    _log(db, t, actor, action, new_state, data.comment)
    return _commit(db, t)


def cm_oficializar(db: Session, ticket_id: int, actor: models.User, data: WorkflowComment) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.OFICIALIZADO)
    _require_role(db, t, actor, [models.ProjectRole.CM])
    _log(db, t, actor, models.AuditAction.CM_OFICIALIZADO, models.TicketState.EN_ANALISIS, data.comment)
    return _commit(db, t)


def submit_impact(db: Session, ticket_id: int, actor: models.User,
                  data: ImpactAnalysisCreate) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.EN_ANALISIS)
    _require_role(db, t, actor, [models.ProjectRole.LIDER_TECNICO])
    if t.impact:
        for field, value in data.model_dump(exclude={"comment"}, exclude_none=True).items():
            setattr(t.impact, field, value)
    else:
        impact = models.TicketImpactAnalysis(
            ticket_id=t.id, tech_lead_id=actor.id,
            **data.model_dump(exclude={"comment"})
        )
        db.add(impact)
    _log(db, t, actor, models.AuditAction.IMPACT_SUBMITTED, models.TicketState.PENDING_CCB, data.comment)
    return _commit(db, t)


def ccb_review(db: Session, ticket_id: int, actor: models.User, data: CcbReview) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.PENDING_CCB)
    _require_role(db, t, actor, [models.ProjectRole.CCB])
    if data.approved:
        new_state = models.TicketState.FAST_TRACK if data.fast_track else models.TicketState.DESARROLLO
        action = models.AuditAction.CCB_FAST_TRACK if data.fast_track else models.AuditAction.CCB_APPROVED
    else:
        new_state = models.TicketState.RECHAZADO
        action = models.AuditAction.CCB_REJECTED
    _log(db, t, actor, action, new_state, data.comment)
    return _commit(db, t)


def assign_devs(db: Session, ticket_id: int, actor: models.User, data: AssignDevs) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    if t.state not in [models.TicketState.FAST_TRACK, models.TicketState.DESARROLLO]:
        raise HTTPException(status_code=422, detail="El ticket debe estar en FAST_TRACK o DESARROLLO")
    _require_role(db, t, actor, [models.ProjectRole.LIDER_TECNICO])
    for assignment in t.assignments:
        db.delete(assignment)
    for dev_id in data.developer_ids:
        db.add(models.TicketAssignment(ticket_id=t.id, user_id=dev_id))
    if t.state == models.TicketState.FAST_TRACK:
        _log(db, t, actor, models.AuditAction.DEVS_ASSIGNED, models.TicketState.DESARROLLO, data.comment)
    else:
        _log(db, t, actor, models.AuditAction.DEVS_ASSIGNED, comment=data.comment)
    return _commit(db, t)


def request_merge(db: Session, ticket_id: int, actor: models.User,
                  data: DevEvidenceCreate) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.DESARROLLO)
    _require_role(db, t, actor, [models.ProjectRole.DEV])
    evidence = models.TicketDevEvidence(
        ticket_id=t.id, dev_id=actor.id,
        git_branch_url=data.git_branch_url,
        pull_request_url=data.pull_request_url,
        notes=data.notes,
    )
    db.add(evidence)
    _log(db, t, actor, models.AuditAction.MERGE_REQUESTED, models.TicketState.PENDING_MERGE)
    return _commit(db, t)


def merge_review(db: Session, ticket_id: int, actor: models.User, data: MergeReview) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.PENDING_MERGE)
    _require_role(db, t, actor, [models.ProjectRole.LIDER_TECNICO])
    new_state = models.TicketState.STAGING_QA if data.approved else models.TicketState.DESARROLLO
    action = models.AuditAction.MERGE_APPROVED if data.approved else models.AuditAction.MERGE_REJECTED
    _log(db, t, actor, action, new_state, data.comment)
    return _commit(db, t)


def qa_review(db: Session, ticket_id: int, actor: models.User,
              approved: bool, observation: str = None, comment: str = None) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.STAGING_QA)
    _require_role(db, t, actor, [models.ProjectRole.QA])
    if not approved and observation:
        db.add(models.TicketQaObservation(
            ticket_id=t.id, qa_id=actor.id, observation_text=observation
        ))
    new_state = models.TicketState.LISTO_DEPLOY if approved else models.TicketState.DESARROLLO
    action = models.AuditAction.QA_APPROVED if approved else models.AuditAction.QA_REJECTED
    _log(db, t, actor, action, new_state, comment)
    return _commit(db, t)


def deploy(db: Session, ticket_id: int, actor: models.User, data: WorkflowComment) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.LISTO_DEPLOY)
    _require_role(db, t, actor, [models.ProjectRole.CM])
    _log(db, t, actor, models.AuditAction.DEPLOYED, models.TicketState.PRODUCCION, data.comment)
    return _commit(db, t)


def uat_sign(db: Session, ticket_id: int, actor: models.User, data: UatSign) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.PRODUCCION)
    _require_role(db, t, actor, [models.ProjectRole.SOLICITANTE])
    new_state = models.TicketState.CONFORMIDAD_FIRMADA if data.approved else models.TicketState.DESARROLLO
    action = models.AuditAction.UAT_SIGNED if data.approved else models.AuditAction.UAT_REJECTED
    _log(db, t, actor, action, new_state, data.comment)
    return _commit(db, t)


def close_ticket(db: Session, ticket_id: int, actor: models.User, data: WorkflowComment) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_state(t, models.TicketState.CONFORMIDAD_FIRMADA)
    _require_role(db, t, actor, [models.ProjectRole.CM])
    _log(db, t, actor, models.AuditAction.TICKET_CLOSED, models.TicketState.CERRADO, data.comment)
    if t.activity_ecm:
        t.activity_ecm.status = models.EcmStatus.APPROVED
    return _commit(db, t)


def escalate_priority(db: Session, ticket_id: int, actor: models.User,
                      data: EscalatePriority) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_role(db, t, actor, [models.ProjectRole.DIRECTOR])
    t.priority = data.priority
    _log(db, t, actor, models.AuditAction.PRIORITY_ESCALATED, comment=data.comment)
    return _commit(db, t)


def archive_ticket(db: Session, ticket_id: int, actor: models.User, data: WorkflowComment) -> models.Ticket:
    if not actor.is_sysadmin:
        raise HTTPException(status_code=403, detail="Solo el administrador puede archivar tickets")
    t = _get_ticket(db, ticket_id)
    _log(db, t, actor, models.AuditAction.TICKET_ARCHIVED, models.TicketState.ARCHIVADO, data.comment)
    return _commit(db, t)


def hotfix(db: Session, ticket_id: int, actor: models.User, data: WorkflowComment) -> models.Ticket:
    t = _get_ticket(db, ticket_id)
    _require_role(db, t, actor, [models.ProjectRole.DIRECTOR])
    t.priority = models.TicketPriority.CRITICAL
    _log(db, t, actor, models.AuditAction.HOTFIX_FLAGGED, models.TicketState.HOTFIX, data.comment)
    return _commit(db, t)

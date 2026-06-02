"""
workflow_service.py
===================
Motor de transición de estados del ticket.

Cada función `action_*` valida:
  1. Que el ticket esté en el estado esperado.
  2. Que el actor tenga el rol correcto en el proyecto.
  3. Aplica la transición y registra el AuditLog.
"""
from typing import List, Optional
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.db import models
from app.core.security import get_project_role


# ---------------------------------------------------------------------------
# Helpers internos
# ---------------------------------------------------------------------------

def _get_membership(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    allowed_roles: List[models.ProjectRole],
) -> models.ProjectMember:
    """Verifica que el actor tenga uno de los roles permitidos en el proyecto del ticket."""
    if actor.is_sysadmin:
        # sysadmin puede consultar; pero aún así obtenemos la membresía si existe
        membership = get_project_role(ticket.project_id, db, actor)
        if membership is None:
            # Creamos un membership virtual para sysadmin sin persistir
            membership = models.ProjectMember(
                user_id=actor.id,
                project_id=ticket.project_id,
                role=models.ProjectRole.GESTOR_CONFIG,
            )
        return membership

    membership = get_project_role(ticket.project_id, db, actor)
    if not membership or membership.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Se requiere uno de los roles: {[r.value for r in allowed_roles]}",
        )
    return membership


def _assert_state(ticket: models.Ticket, expected: models.TicketState) -> None:
    if ticket.state != expected:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"El ticket debe estar en estado '{expected.value}', actualmente está en '{ticket.state.value}'",
        )


def _assert_states(ticket: models.Ticket, expected: List[models.TicketState]) -> None:
    if ticket.state not in expected:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Estado inválido para esta acción. Estado actual: '{ticket.state.value}'",
        )


def _log(
    db: Session,
    ticket: models.Ticket,
    actor_id: int,
    action: models.AuditAction,
    from_state: Optional[models.TicketState],
    to_state: Optional[models.TicketState],
    comment: Optional[str] = None,
) -> None:
    entry = models.TicketAuditLog(
        ticket_id=ticket.id,
        actor_id=actor_id,
        action=action,
        from_state=from_state,
        to_state=to_state,
        comment=comment,
    )
    db.add(entry)


def _transition(
    db: Session,
    ticket: models.Ticket,
    actor_id: int,
    action: models.AuditAction,
    new_state: models.TicketState,
    comment: Optional[str] = None,
) -> models.Ticket:
    from_state = ticket.state
    ticket.state = new_state
    _log(db, ticket, actor_id, action, from_state, new_state, comment)
    db.commit()
    db.refresh(ticket)
    return ticket


# ---------------------------------------------------------------------------
# Acciones de Workflow
# ---------------------------------------------------------------------------

def submit_ticket(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    comment: Optional[str] = None,
) -> models.Ticket:
    """SOLICITANTE envía el ticket al director para revisión."""
    _assert_state(ticket, models.TicketState.DRAFT)

    # Solo el solicitante dueño o sysadmin puede enviar
    if not actor.is_sysadmin and ticket.requester_id != actor.id:
        membership = get_project_role(ticket.project_id, db, actor)
        if not membership or membership.role != models.ProjectRole.SOLICITANTE:
            raise HTTPException(status_code=403, detail="Solo el solicitante puede enviar el ticket")

    return _transition(
        db, ticket, actor.id,
        models.AuditAction.TICKET_CREATED,
        models.TicketState.PENDING_DIRECTOR,
        comment,
    )


def director_review(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    approved: bool,
    comment: Optional[str] = None,
) -> models.Ticket:
    """DIRECTOR aprueba o rechaza el ticket."""
    _assert_state(ticket, models.TicketState.PENDING_DIRECTOR)
    _get_membership(db, ticket, actor, [models.ProjectRole.DIRECTOR])

    if approved:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.DIRECTOR_APPROVED,
            models.TicketState.OFICIALIZADO,
            comment,
        )
    else:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.DIRECTOR_REJECTED,
            models.TicketState.RECHAZADO,
            comment,
        )


def oficializar(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    comment: Optional[str] = None,
) -> models.Ticket:
    """GESTOR_CONFIG inicia el análisis del ticket oficializado."""
    _assert_state(ticket, models.TicketState.OFICIALIZADO)
    _get_membership(db, ticket, actor, [models.ProjectRole.GESTOR_CONFIG])

    return _transition(
        db, ticket, actor.id,
        models.AuditAction.GESTOR_OFICIALIZADO,
        models.TicketState.EN_ANALISIS,
        comment,
    )


def emit_technical_proposal(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    estimated_hours: int,
    estimated_cost: str,
    comment: Optional[str] = None,
) -> models.Ticket:
    """LIDER_TECNICO emite propuesta técnica y envía al CCB."""
    _assert_state(ticket, models.TicketState.EN_ANALISIS)
    _get_membership(db, ticket, actor, [models.ProjectRole.LIDER_TECNICO])

    ticket.estimated_hours = estimated_hours
    ticket.estimated_cost = estimated_cost
    db.flush()

    return _transition(
        db, ticket, actor.id,
        models.AuditAction.ANALISIS_EMITIDO,
        models.TicketState.PENDING_CCB,
        comment,
    )


def ccb_review(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    approved: bool,
    is_fast_track: bool = False,
    cost_assignee: Optional[str] = None,
    comment: Optional[str] = None,
) -> models.Ticket:
    """CCB aprueba (normal o fast-track) o rechaza el ticket."""
    _assert_state(ticket, models.TicketState.PENDING_CCB)
    _get_membership(db, ticket, actor, [models.ProjectRole.CCB])

    if not approved:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.CCB_REJECTED,
            models.TicketState.RECHAZADO,
            comment,
        )

    if cost_assignee:
        ticket.cost_assignee = cost_assignee
        db.flush()

    if is_fast_track:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.FAST_TRACK_APPROVED,
            models.TicketState.FAST_TRACK,
            comment,
        )
    else:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.CCB_APPROVED,
            models.TicketState.DESARROLLO,
            comment,
        )


def assign_developers(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    developer_ids: List[int],
    comment: Optional[str] = None,
) -> models.Ticket:
    """LIDER_TECNICO asigna desarrolladores al ticket."""
    _assert_states(ticket, [models.TicketState.FAST_TRACK, models.TicketState.DESARROLLO])
    _get_membership(db, ticket, actor, [models.ProjectRole.LIDER_TECNICO])

    # Limpiar asignaciones anteriores
    db.query(models.TicketAssignment).filter(
        models.TicketAssignment.ticket_id == ticket.id
    ).delete()

    # Validar y crear nuevas asignaciones
    for dev_id in developer_ids:
        dev_membership = db.query(models.ProjectMember).filter(
            models.ProjectMember.project_id == ticket.project_id,
            models.ProjectMember.user_id == dev_id,
            models.ProjectMember.role == models.ProjectRole.DEV,
        ).first()
        if not dev_membership:
            raise HTTPException(
                status_code=400,
                detail=f"El usuario {dev_id} no es DEV en este proyecto",
            )
        assignment = models.TicketAssignment(ticket_id=ticket.id, user_id=dev_id)
        db.add(assignment)

    # Si venía de FAST_TRACK, transicionar a DESARROLLO
    from_state = ticket.state
    if ticket.state == models.TicketState.FAST_TRACK:
        ticket.state = models.TicketState.DESARROLLO

    _log(
        db, ticket, actor.id,
        models.AuditAction.TASKS_ASSIGNED,
        from_state, ticket.state,
        comment or f"Devs asignados: {developer_ids}",
    )
    db.commit()
    db.refresh(ticket)
    return ticket


def request_merge(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    comment: Optional[str] = None,
) -> models.Ticket:
    """DEV solicita revisión de código (merge request)."""
    _assert_state(ticket, models.TicketState.DESARROLLO)

    # Verificar que el actor está asignado al ticket
    assignment = db.query(models.TicketAssignment).filter(
        models.TicketAssignment.ticket_id == ticket.id,
        models.TicketAssignment.user_id == actor.id,
    ).first()
    if not assignment and not actor.is_sysadmin:
        membership = get_project_role(ticket.project_id, db, actor)
        if not membership or membership.role != models.ProjectRole.DEV:
            raise HTTPException(status_code=403, detail="Solo DEVs asignados pueden solicitar merge")

    return _transition(
        db, ticket, actor.id,
        models.AuditAction.MERGE_REQUESTED,
        models.TicketState.PENDING_MERGE,
        comment,
    )


def merge_review(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    approved: bool,
    comment: Optional[str] = None,
) -> models.Ticket:
    """LIDER_TECNICO aprueba o rechaza el merge request."""
    _assert_state(ticket, models.TicketState.PENDING_MERGE)
    _get_membership(db, ticket, actor, [models.ProjectRole.LIDER_TECNICO])

    if approved:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.MERGE_APPROVED,
            models.TicketState.STAGING_QA,
            comment,
        )
    else:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.MERGE_REJECTED,
            models.TicketState.DESARROLLO,
            comment,
        )


def qa_review(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    approved: bool,
    comment: Optional[str] = None,
) -> models.Ticket:
    """QA aprueba o rechaza el ticket en staging."""
    _assert_state(ticket, models.TicketState.STAGING_QA)
    _get_membership(db, ticket, actor, [models.ProjectRole.QA])

    if approved:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.QA_APPROVED,
            models.TicketState.LISTO_DEPLOY,
            comment,
        )
    else:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.QA_REJECTED,
            models.TicketState.DESARROLLO,
            comment,
        )


def deploy(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    comment: Optional[str] = None,
) -> models.Ticket:
    """GESTOR_CONFIG realiza el deploy a producción."""
    _assert_state(ticket, models.TicketState.LISTO_DEPLOY)
    _get_membership(db, ticket, actor, [models.ProjectRole.GESTOR_CONFIG])

    return _transition(
        db, ticket, actor.id,
        models.AuditAction.DEPLOYED,
        models.TicketState.PRODUCCION,
        comment,
    )


def uat_sign(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    approved: bool,
    comment: Optional[str] = None,
) -> models.Ticket:
    """SOLICITANTE firma el acta UAT (aprueba o rechaza conformidad)."""
    _assert_state(ticket, models.TicketState.PRODUCCION)

    # Solo el solicitante dueño o sysadmin
    if not actor.is_sysadmin and ticket.requester_id != actor.id:
        membership = get_project_role(ticket.project_id, db, actor)
        if not membership or membership.role != models.ProjectRole.SOLICITANTE:
            raise HTTPException(status_code=403, detail="Solo el solicitante puede firmar el UAT")

    if approved:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.UAT_SIGNED,
            models.TicketState.CONFORMIDAD_FIRMADA,
            comment,
        )
    else:
        return _transition(
            db, ticket, actor.id,
            models.AuditAction.UAT_REJECTED,
            models.TicketState.DESARROLLO,
            comment,
        )


def close_ticket(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    comment: Optional[str] = None,
) -> models.Ticket:
    """GESTOR_CONFIG cierra formalmente el ticket."""
    _assert_state(ticket, models.TicketState.CONFORMIDAD_FIRMADA)
    _get_membership(db, ticket, actor, [models.ProjectRole.GESTOR_CONFIG])

    return _transition(
        db, ticket, actor.id,
        models.AuditAction.TICKET_CLOSED,
        models.TicketState.CERRADO,
        comment,
    )


def escalate_priority(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    new_priority: models.TicketPriority,
    comment: Optional[str] = None,
) -> models.Ticket:
    """DIRECTOR o sysadmin escala la prioridad del ticket."""
    if not actor.is_sysadmin:
        _get_membership(db, ticket, actor, [models.ProjectRole.DIRECTOR])

    old_priority = ticket.priority
    ticket.priority = new_priority
    _log(
        db, ticket, actor.id,
        models.AuditAction.PRIORITY_ESCALATED,
        ticket.state, ticket.state,
        comment or f"Prioridad cambiada de {old_priority.value} a {new_priority.value}",
    )
    db.commit()
    db.refresh(ticket)
    return ticket


def archive_ticket(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    comment: Optional[str] = None,
) -> models.Ticket:
    """Solo sysadmin puede archivar un ticket en cualquier estado."""
    if not actor.is_sysadmin:
        raise HTTPException(status_code=403, detail="Solo el administrador puede archivar tickets")

    return _transition(
        db, ticket, actor.id,
        models.AuditAction.TICKET_CLOSED,
        models.TicketState.ARCHIVADO,
        comment or "Ticket archivado por administrador",
    )


def mark_hotfix(
    db: Session,
    ticket: models.Ticket,
    actor: models.User,
    comment: Optional[str] = None,
) -> models.Ticket:
    """DIRECTOR o sysadmin marca el ticket como HOTFIX crítico."""
    if not actor.is_sysadmin:
        _get_membership(db, ticket, actor, [models.ProjectRole.DIRECTOR])

    from_state = ticket.state
    ticket.state = models.TicketState.HOTFIX
    ticket.priority = models.TicketPriority.CRITICAL
    _log(
        db, ticket, actor.id,
        models.AuditAction.PRIORITY_ESCALATED,
        from_state, models.TicketState.HOTFIX,
        comment or "Marcado como HOTFIX crítico",
    )
    db.commit()
    db.refresh(ticket)
    return ticket

from typing import List, Optional
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException
from app.db import models
from app.schemas.all import (
    MethodologyCreate, StageCreate, PhaseCreate, EcmDefCreate,
    ProjectCreate, ProjectUpdate, MemberAdd, ActivityCreate, ActivityUpdate,
    ActivityEcmCreate, ProgressReportCreate,
)


# ─── Methodologies ───────────────────────────

def list_methodologies(db: Session) -> List[models.Methodology]:
    return db.query(models.Methodology).filter_by(is_active=True).all()


def get_methodology(db: Session, mid: int) -> models.Methodology:
    m = db.query(models.Methodology).options(
        joinedload(models.Methodology.stages)
        .joinedload(models.MethodologyStage.phases)
        .joinedload(models.MethodologyPhase.ecm_defs)
    ).filter_by(id=mid).first()
    if not m:
        raise HTTPException(status_code=404, detail="Metodología no encontrada")
    return m


def create_methodology(db: Session, data: MethodologyCreate) -> models.Methodology:
    m = models.Methodology(name=data.name, description=data.description)
    db.add(m)
    db.commit()
    db.refresh(m)
    return m


def add_stage(db: Session, methodology_id: int, data: StageCreate) -> models.MethodologyStage:
    get_methodology(db, methodology_id)
    stage = models.MethodologyStage(
        methodology_id=methodology_id, name=data.name, order_index=data.order_index
    )
    db.add(stage)
    db.flush()
    for p in data.phases:
        phase = models.MethodologyPhase(
            stage_id=stage.id, name=p.name, order_index=p.order_index
        )
        db.add(phase)
        db.flush()
        for e in p.ecm_defs:
            db.add(models.MethodologyEcmDef(
                phase_id=phase.id, name=e.name, type=e.type,
                description=e.description, is_mandatory=e.is_mandatory
            ))
    db.commit()
    db.refresh(stage)
    return stage


def add_phase(db: Session, stage_id: int, data: PhaseCreate) -> models.MethodologyPhase:
    stage = db.get(models.MethodologyStage, stage_id)
    if not stage:
        raise HTTPException(status_code=404, detail="Etapa no encontrada")
    phase = models.MethodologyPhase(
        stage_id=stage_id, name=data.name, order_index=data.order_index
    )
    db.add(phase)
    db.flush()
    for e in data.ecm_defs:
        db.add(models.MethodologyEcmDef(
            phase_id=phase.id, name=e.name, type=e.type,
            description=e.description, is_mandatory=e.is_mandatory
        ))
    db.commit()
    db.refresh(phase)
    return phase


def add_ecm_def(db: Session, phase_id: int, data: EcmDefCreate) -> models.MethodologyEcmDef:
    phase = db.get(models.MethodologyPhase, phase_id)
    if not phase:
        raise HTTPException(status_code=404, detail="Fase no encontrada")
    ecm = models.MethodologyEcmDef(phase_id=phase_id, **data.model_dump())
    db.add(ecm)
    db.commit()
    db.refresh(ecm)
    return ecm


# ─── Projects ────────────────────────────────

def list_projects(db: Session, user: models.User) -> List[models.Project]:
    if user.is_sysadmin:
        return db.query(models.Project).all()
    ids = [m.project_id for m in user.memberships]
    return db.query(models.Project).filter(models.Project.id.in_(ids)).all()


def get_project(db: Session, project_id: int) -> models.Project:
    p = db.get(models.Project, project_id)
    if not p:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado")
    return p


def create_project(db: Session, data: ProjectCreate) -> models.Project:
    p = models.Project(**data.model_dump())
    db.add(p)
    db.commit()
    db.refresh(p)
    return p


def update_project(db: Session, project_id: int, data: ProjectUpdate) -> models.Project:
    p = get_project(db, project_id)
    
    update_data = data.model_dump(exclude_none=True)
    
    if "methodology_id" in update_data and update_data["methodology_id"] != p.methodology_id:
        has_activities = db.query(models.ProjectActivity).filter_by(project_id=project_id).first() is not None
        if has_activities:
            raise HTTPException(
                status_code=400,
                detail="No se puede cambiar la metodología de un proyecto que ya tiene actividades en su cronograma."
            )

    for field, value in update_data.items():
        setattr(p, field, value)
        
    db.commit()
    db.refresh(p)
    return p


def delete_project(db: Session, project_id: int):
    p = get_project(db, project_id)
    db.delete(p)
    db.commit()


def list_members(db: Session, project_id: int) -> List[models.ProjectMember]:
    return db.query(models.ProjectMember).options(
        joinedload(models.ProjectMember.user)
    ).filter_by(project_id=project_id).all()


def get_membership(db: Session, project_id: int, user_id: int) -> Optional[models.ProjectMember]:
    return db.query(models.ProjectMember).filter_by(
        project_id=project_id, user_id=user_id
    ).first()


def add_member(db: Session, project_id: int, data: MemberAdd) -> models.ProjectMember:
    get_project(db, project_id)
    existing = get_membership(db, project_id, data.user_id)
    if existing:
        raise HTTPException(status_code=400, detail="El usuario ya es miembro del proyecto")
    m = models.ProjectMember(project_id=project_id, user_id=data.user_id, role=data.role)
    db.add(m)
    db.commit()
    db.refresh(m)
    return m


def remove_member(db: Session, project_id: int, user_id: int):
    m = get_membership(db, project_id, user_id)
    if not m:
        raise HTTPException(status_code=404, detail="Miembro no encontrado")
    db.delete(m)
    db.commit()


# ─── Schedule ────────────────────────────────

def list_activities(db: Session, project_id: int) -> List[models.ScheduleActivity]:
    return db.query(models.ScheduleActivity).options(
        joinedload(models.ScheduleActivity.ecms)
    ).filter_by(project_id=project_id).all()


def get_activity(db: Session, activity_id: int) -> models.ScheduleActivity:
    a = db.query(models.ScheduleActivity).options(
        joinedload(models.ScheduleActivity.ecms)
    ).filter_by(id=activity_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Actividad no encontrada")
    return a


def create_activity(db: Session, project_id: int, data: ActivityCreate) -> models.ScheduleActivity:
    get_project(db, project_id)
    ecms_data = data.ecms
    activity_data = data.model_dump(exclude={"ecms"})
    a = models.ScheduleActivity(project_id=project_id, **activity_data)
    db.add(a)
    db.flush()
    for ecm in ecms_data:
        db.add(models.ActivityEcm(activity_id=a.id, **ecm.model_dump()))
    db.commit()
    db.refresh(a)
    return a


def update_activity(db: Session, activity_id: int, data: ActivityUpdate) -> models.ScheduleActivity:
    a = get_activity(db, activity_id)
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(a, field, value)
    db.commit()
    db.refresh(a)
    return a


def delete_activity(db: Session, activity_id: int):
    a = get_activity(db, activity_id)
    db.delete(a)
    db.commit()


def add_ecm_to_activity(db: Session, activity_id: int, data: ActivityEcmCreate) -> models.ActivityEcm:
    get_activity(db, activity_id)
    ecm = models.ActivityEcm(activity_id=activity_id, **data.model_dump())
    db.add(ecm)
    db.commit()
    db.refresh(ecm)
    return ecm


def report_progress(db: Session, activity_id: int, reporter: models.User,
                    data: ProgressReportCreate) -> models.ProgressReport:
    a = get_activity(db, activity_id)
    report = models.ProgressReport(
        activity_id=activity_id,
        reporter_id=reporter.id,
        reported_percentage=data.reported_percentage,
        comment=data.comment,
    )
    db.add(report)
    a.progress_percentage = data.reported_percentage
    db.commit()
    db.refresh(report)
    return report

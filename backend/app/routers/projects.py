from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from app.db.session import get_db
from app.db import models
from app.schemas.all import (
    ProjectCreate, ProjectUpdate, ProjectOut, MemberAdd, MemberOut,
    ActivityCreate, ActivityUpdate, ActivityOut, ActivityEcmCreate, ActivityEcmOut,
    ProgressReportCreate, ProgressReportOut,
)
from app.services import project_service
from app.core.security import get_current_user, require_sysadmin

router = APIRouter(prefix="/projects", tags=["Projects"])


# ─── Projects ────────────────────────────────

@router.get("", response_model=List[ProjectOut])
def list_projects(db: Session = Depends(get_db), user=Depends(get_current_user)):
    return project_service.list_projects(db, user)


@router.post("", response_model=ProjectOut, status_code=201)
def create_project(data: ProjectCreate, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return project_service.create_project(db, data)


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    return project_service.get_project(db, project_id)


@router.patch("/{project_id}", response_model=ProjectOut)
def update_project(project_id: int, data: ProjectUpdate,
                   db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return project_service.update_project(db, project_id, data)


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: int, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    project_service.delete_project(db, project_id)


# ─── Members ─────────────────────────────────

@router.get("/{project_id}/members", response_model=List[MemberOut])
def list_members(project_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    return project_service.list_members(db, project_id)


@router.post("/{project_id}/members", response_model=MemberOut, status_code=201)
def add_member(project_id: int, data: MemberAdd,
               db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return project_service.add_member(db, project_id, data)


@router.delete("/{project_id}/members/{user_id}", status_code=204)
def remove_member(project_id: int, user_id: int,
                  db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    project_service.remove_member(db, project_id, user_id)


# ─── Schedule ────────────────────────────────

@router.get("/{project_id}/activities", response_model=List[ActivityOut])
def list_activities(project_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    return project_service.list_activities(db, project_id)


@router.post("/{project_id}/activities", response_model=ActivityOut, status_code=201)
def create_activity(project_id: int, data: ActivityCreate,
                    db: Session = Depends(get_db), _=Depends(get_current_user)):
    return project_service.create_activity(db, project_id, data)


@router.patch("/{project_id}/activities/{activity_id}", response_model=ActivityOut)
def update_activity(project_id: int, activity_id: int, data: ActivityUpdate,
                    db: Session = Depends(get_db), _=Depends(get_current_user)):
    return project_service.update_activity(db, activity_id, data)


@router.delete("/{project_id}/activities/{activity_id}", status_code=204)
def delete_activity(project_id: int, activity_id: int,
                    db: Session = Depends(get_db), _=Depends(get_current_user)):
    project_service.delete_activity(db, activity_id)


@router.post("/{project_id}/activities/{activity_id}/ecms", response_model=ActivityEcmOut, status_code=201)
def add_ecm(project_id: int, activity_id: int, data: ActivityEcmCreate,
            db: Session = Depends(get_db), _=Depends(get_current_user)):
    return project_service.add_ecm_to_activity(db, activity_id, data)


@router.post("/{project_id}/activities/{activity_id}/progress",
             response_model=ProgressReportOut, status_code=201)
def report_progress(project_id: int, activity_id: int, data: ProgressReportCreate,
                    db: Session = Depends(get_db), user=Depends(get_current_user)):
    return project_service.report_progress(db, activity_id, user, data)


# ─── Tickets del Proyecto ────────────────────

from app.schemas.all import TicketCreate, TicketOut
from app.services import ticket_service

@router.get("/{project_id}/tickets", response_model=List[TicketOut])
def list_tickets(project_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    return ticket_service.list_tickets(db, project_id)


@router.post("/{project_id}/tickets", response_model=TicketOut, status_code=201)
def create_ticket(project_id: int, data: TicketCreate,
                  db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ticket_service.create_ticket(db, project_id, user, data)

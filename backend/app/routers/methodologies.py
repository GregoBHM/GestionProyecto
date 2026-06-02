from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.db import models
from app.schemas.all import (
    MethodologyCreate, MethodologyOut, MethodologyDetailOut,
    StageCreate, PhaseCreate, EcmDefCreate, EcmDefOut,
)
from app.services import project_service
from app.core.security import get_current_user, require_sysadmin
from typing import List

router = APIRouter(prefix="/methodologies", tags=["Methodologies"])


@router.get("", response_model=List[MethodologyOut])
def list_methodologies(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return project_service.list_methodologies(db)


@router.get("/{mid}", response_model=MethodologyDetailOut)
def get_methodology(mid: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    return project_service.get_methodology(db, mid)


@router.post("", response_model=MethodologyOut, status_code=201)
def create_methodology(data: MethodologyCreate, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return project_service.create_methodology(db, data)


@router.post("/{mid}/stages", status_code=201)
def add_stage(mid: int, data: StageCreate, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return project_service.add_stage(db, mid, data)


@router.post("/stages/{stage_id}/phases", status_code=201)
def add_phase(stage_id: int, data: PhaseCreate, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return project_service.add_phase(db, stage_id, data)


@router.post("/phases/{phase_id}/ecm-defs", response_model=EcmDefOut, status_code=201)
def add_ecm_def(phase_id: int, data: EcmDefCreate, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return project_service.add_ecm_def(db, phase_id, data)

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.db import models
from app.schemas.all import (
    ClientCreate, ClientOut, DevTeamCreate, DevTeamOut,
    UserCreate, UserOut, UserUpdate,
)
from app.services import admin_service
from app.core.security import get_current_user, require_sysadmin
from typing import List

router = APIRouter(prefix="/admin", tags=["Admin"])


# ─── Clients ─────────────────────────────────

@router.get("/clients", response_model=List[ClientOut])
def list_clients(db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return admin_service.list_clients(db)


@router.post("/clients", response_model=ClientOut, status_code=201)
def create_client(data: ClientCreate, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return admin_service.create_client(db, data)


@router.delete("/clients/{client_id}", status_code=204)
def delete_client(client_id: int, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    admin_service.delete_client(db, client_id)


# ─── DevTeams ────────────────────────────────

@router.get("/teams", response_model=List[DevTeamOut])
def list_teams(db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return admin_service.list_teams(db)


@router.post("/teams", response_model=DevTeamOut, status_code=201)
def create_team(data: DevTeamCreate, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return admin_service.create_team(db, data)


# ─── Users ───────────────────────────────────

@router.get("/users", response_model=List[UserOut])
def list_users(db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return admin_service.list_users(db)


@router.post("/users", response_model=UserOut, status_code=201)
def create_user(data: UserCreate, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return admin_service.create_user(db, data)


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserUpdate, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return admin_service.update_user(db, user_id, data)


@router.patch("/users/{user_id}/toggle-active", response_model=UserOut)
def toggle_active(user_id: int, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return admin_service.toggle_active(db, user_id)


@router.patch("/users/{user_id}/toggle-sysadmin", response_model=UserOut)
def toggle_sysadmin(user_id: int, db: Session = Depends(get_db), _=Depends(require_sysadmin)):
    return admin_service.toggle_sysadmin(db, user_id)

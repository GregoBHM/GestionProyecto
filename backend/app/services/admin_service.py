from typing import List, Optional
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.db import models
from app.schemas.all import ClientCreate, DevTeamCreate, UserCreate, UserUpdate
from app.core.security import hash_password


# ─── Clients ─────────────────────────────────

def list_clients(db: Session) -> List[models.Client]:
    return db.query(models.Client).all()


def get_client(db: Session, client_id: int) -> models.Client:
    c = db.get(models.Client, client_id)
    if not c:
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    return c


def create_client(db: Session, data: ClientCreate) -> models.Client:
    c = models.Client(**data.model_dump())
    db.add(c)
    db.commit()
    db.refresh(c)
    return c


def delete_client(db: Session, client_id: int):
    c = get_client(db, client_id)
    db.delete(c)
    db.commit()


# ─── DevTeams ────────────────────────────────

def list_teams(db: Session) -> List[models.DevTeam]:
    return db.query(models.DevTeam).all()


def get_team(db: Session, team_id: int) -> models.DevTeam:
    t = db.get(models.DevTeam, team_id)
    if not t:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    return t


def create_team(db: Session, data: DevTeamCreate) -> models.DevTeam:
    t = models.DevTeam(**data.model_dump())
    db.add(t)
    db.commit()
    db.refresh(t)
    return t


# ─── Users ───────────────────────────────────

def list_users(db: Session) -> List[models.User]:
    return db.query(models.User).all()


def get_user(db: Session, user_id: int) -> models.User:
    u = db.get(models.User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    return u


def create_user(db: Session, data: UserCreate) -> models.User:
    if db.query(models.User).filter_by(email=data.email).first():
        raise HTTPException(status_code=400, detail="El email ya está registrado")
    u = models.User(
        email=data.email,
        full_name=data.full_name,
        phone=data.phone,
        password_hash=hash_password(data.password),
        is_sysadmin=data.is_sysadmin,
        client_id=data.client_id,
        team_id=data.team_id,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


def update_user(db: Session, user_id: int, data: UserUpdate) -> models.User:
    u = get_user(db, user_id)
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(u, field, value)
    db.commit()
    db.refresh(u)
    return u


def toggle_active(db: Session, user_id: int) -> models.User:
    u = get_user(db, user_id)
    u.is_active = not u.is_active
    db.commit()
    db.refresh(u)
    return u


def toggle_sysadmin(db: Session, user_id: int) -> models.User:
    u = get_user(db, user_id)
    u.is_sysadmin = not u.is_sysadmin
    db.commit()
    db.refresh(u)
    return u

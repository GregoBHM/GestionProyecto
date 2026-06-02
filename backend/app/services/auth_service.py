from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.db import models
from app.core.security import hash_password, verify_password


def authenticate_user(db: Session, email: str, password: str) -> models.User:
    user = db.query(models.User).filter(models.User.email == email, models.User.is_active == True).first()
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales incorrectas")
    return user


def create_user(db: Session, email: str, full_name: str, password: str, is_sysadmin: bool = False) -> models.User:
    existing = db.query(models.User).filter(models.User.email == email).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El email ya está registrado")
    user = models.User(
        email=email,
        full_name=full_name,
        password_hash=hash_password(password),
        is_sysadmin=is_sysadmin,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

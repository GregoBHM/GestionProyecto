from pydantic import BaseModel, EmailStr
from datetime import datetime
from app.db.models import ProjectRole


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str
    password: str
    is_sysadmin: bool = False


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    is_sysadmin: bool
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class ProjectCreate(BaseModel):
    name: str
    description: str | None = None


class ProjectOut(BaseModel):
    id: int
    name: str
    description: str | None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class MemberAdd(BaseModel):
    user_id: int
    role: ProjectRole


class MemberOut(BaseModel):
    id: int
    user_id: int
    project_id: int
    role: ProjectRole
    assigned_at: datetime

    model_config = {"from_attributes": True}


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

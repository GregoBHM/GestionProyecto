import enum
from datetime import datetime, date
from sqlalchemy import (
    Boolean, Column, Date, DateTime, Enum, Float,
    ForeignKey, Integer, String, Text, UniqueConstraint
)
from sqlalchemy.orm import relationship
from app.db.session import Base


# ─────────────────────────────────────────────
# ENUMS
# ─────────────────────────────────────────────

class ProjectRole(str, enum.Enum):
    SOLICITANTE    = "SOLICITANTE"
    DIRECTOR       = "DIRECTOR"
    LIDER_TECNICO  = "LIDER_TECNICO"
    CM             = "CM"           # Gestor de Configuración
    CCB            = "CCB"
    DEV            = "DEV"
    QA             = "QA"


class ProjectState(str, enum.Enum):
    ACTIVE    = "ACTIVE"
    PAUSED    = "PAUSED"
    COMPLETED = "COMPLETED"
    ARCHIVED  = "ARCHIVED"


class EcmType(str, enum.Enum):
    DOCUMENT = "DOCUMENT"  # SRS, SAD, Manual de Usuario
    DIAGRAM  = "DIAGRAM"   # Diagrama de Clases, Casos de Uso
    CODE     = "CODE"      # Código Fuente
    TEST     = "TEST"      # Plan de Pruebas
    OTHER    = "OTHER"


class EcmStatus(str, enum.Enum):
    PENDING     = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    REVIEW      = "REVIEW"
    APPROVED    = "APPROVED"


class TicketState(str, enum.Enum):
    DRAFT              = "DRAFT"
    PENDING_DIRECTOR   = "PENDING_DIRECTOR"
    OFICIALIZADO       = "OFICIALIZADO"
    EN_ANALISIS        = "EN_ANALISIS"
    PENDING_CCB        = "PENDING_CCB"
    FAST_TRACK         = "FAST_TRACK"
    DESARROLLO         = "DESARROLLO"
    PENDING_MERGE      = "PENDING_MERGE"
    STAGING_QA         = "STAGING_QA"
    LISTO_DEPLOY       = "LISTO_DEPLOY"
    PRODUCCION         = "PRODUCCION"
    CONFORMIDAD_FIRMADA= "CONFORMIDAD_FIRMADA"
    CERRADO            = "CERRADO"
    RECHAZADO          = "RECHAZADO"
    ARCHIVADO          = "ARCHIVADO"
    HOTFIX             = "HOTFIX"


class TicketPriority(str, enum.Enum):
    LOW      = "LOW"
    NORMAL   = "NORMAL"
    HIGH     = "HIGH"
    CRITICAL = "CRITICAL"


class TicketChangeType(str, enum.Enum):
    NUEVA_FUNCIONALIDAD = "NUEVA_FUNCIONALIDAD"
    MEJORA              = "MEJORA"
    CORRECCION_BUG      = "CORRECCION_BUG"
    SOPORTE             = "SOPORTE"


class QaObservationStatus(str, enum.Enum):
    OPEN     = "OPEN"
    RESOLVED = "RESOLVED"


class AuditAction(str, enum.Enum):
    TICKET_CREATED      = "TICKET_CREATED"
    SUBMITTED           = "SUBMITTED"
    DIRECTOR_APPROVED   = "DIRECTOR_APPROVED"
    DIRECTOR_REJECTED   = "DIRECTOR_REJECTED"
    CM_OFICIALIZADO     = "CM_OFICIALIZADO"
    IMPACT_SUBMITTED    = "IMPACT_SUBMITTED"
    CCB_APPROVED        = "CCB_APPROVED"
    CCB_REJECTED        = "CCB_REJECTED"
    CCB_FAST_TRACK      = "CCB_FAST_TRACK"
    DEVS_ASSIGNED       = "DEVS_ASSIGNED"
    MERGE_REQUESTED     = "MERGE_REQUESTED"
    MERGE_APPROVED      = "MERGE_APPROVED"
    MERGE_REJECTED      = "MERGE_REJECTED"
    QA_APPROVED         = "QA_APPROVED"
    QA_REJECTED         = "QA_REJECTED"
    DEPLOYED            = "DEPLOYED"
    UAT_SIGNED          = "UAT_SIGNED"
    UAT_REJECTED        = "UAT_REJECTED"
    TICKET_CLOSED       = "TICKET_CLOSED"
    PRIORITY_ESCALATED  = "PRIORITY_ESCALATED"
    TICKET_ARCHIVED     = "TICKET_ARCHIVED"
    HOTFIX_FLAGGED      = "HOTFIX_FLAGGED"


# ─────────────────────────────────────────────
# A. CATÁLOGOS GLOBALES
# ─────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id            = Column(Integer, primary_key=True, index=True)
    email         = Column(String(255), unique=True, nullable=False, index=True)
    full_name     = Column(String(255), nullable=False)
    password_hash = Column(String(512), nullable=False)
    phone         = Column(String(50))
    is_sysadmin   = Column(Boolean, default=False, nullable=False)
    is_active     = Column(Boolean, default=True, nullable=False)
    created_at    = Column(DateTime, default=datetime.utcnow, nullable=False)

    client_id  = Column(Integer, ForeignKey("clients.id"), nullable=True)
    team_id    = Column(Integer, ForeignKey("dev_teams.id"), nullable=True)

    client   = relationship("Client", back_populates="users")
    team     = relationship("DevTeam", back_populates="members")
    memberships = relationship("ProjectMember", back_populates="user")


class Client(Base):
    """Organización / empresa del Solicitante (docente evaluador o cliente)."""
    __tablename__ = "clients"

    id            = Column(Integer, primary_key=True, index=True)
    name          = Column(String(255), nullable=False)
    contact_email = Column(String(255))
    phone         = Column(String(50))
    created_at    = Column(DateTime, default=datetime.utcnow, nullable=False)

    users    = relationship("User", back_populates="client")
    projects = relationship("Project", back_populates="client")


class DevTeam(Base):
    """Agrupación de Devs/QAs que puede asignarse a proyectos."""
    __tablename__ = "dev_teams"

    id          = Column(Integer, primary_key=True, index=True)
    name        = Column(String(255), nullable=False)
    description = Column(Text)
    created_at  = Column(DateTime, default=datetime.utcnow, nullable=False)

    members  = relationship("User", back_populates="team")
    projects = relationship("Project", back_populates="dev_team")


# ─────────────────────────────────────────────
# B. ÁRBOL DE METODOLOGÍA SCM
# ─────────────────────────────────────────────

class Methodology(Base):
    """Marco de trabajo: RUP, Scrum, Cascada, etc."""
    __tablename__ = "methodologies"

    id          = Column(Integer, primary_key=True, index=True)
    name        = Column(String(255), nullable=False)
    description = Column(Text)
    is_active   = Column(Boolean, default=True, nullable=False)
    created_at  = Column(DateTime, default=datetime.utcnow, nullable=False)

    stages   = relationship("MethodologyStage", back_populates="methodology",
                            order_by="MethodologyStage.order_index",
                            cascade="all, delete-orphan")
    projects = relationship("Project", back_populates="methodology")


class MethodologyStage(Base):
    """Etapas de la metodología: Iniciación, Elaboración, Construcción, Transición."""
    __tablename__ = "methodology_stages"

    id             = Column(Integer, primary_key=True, index=True)
    methodology_id = Column(Integer, ForeignKey("methodologies.id"), nullable=False)
    name           = Column(String(255), nullable=False)
    order_index    = Column(Integer, nullable=False, default=0)

    methodology = relationship("Methodology", back_populates="stages")
    phases      = relationship("MethodologyPhase", back_populates="stage",
                               order_by="MethodologyPhase.order_index",
                               cascade="all, delete-orphan")


class MethodologyPhase(Base):
    """Fases dentro de cada etapa: Arquitectura, Desarrollo, Estabilización."""
    __tablename__ = "methodology_phases"

    id          = Column(Integer, primary_key=True, index=True)
    stage_id    = Column(Integer, ForeignKey("methodology_stages.id"), nullable=False)
    name        = Column(String(255), nullable=False)
    order_index = Column(Integer, nullable=False, default=0)

    stage    = relationship("MethodologyStage", back_populates="phases")
    ecm_defs = relationship("MethodologyEcmDef", back_populates="phase",
                            cascade="all, delete-orphan")
    activities = relationship("ScheduleActivity", back_populates="phase")


class MethodologyEcmDef(Base):
    """
    Definición de Elemento de Configuración de Software (ECM) por fase.
    Ej: "Código Fuente" (CODE) dentro de la fase "Desarrollo".
    """
    __tablename__ = "methodology_ecm_defs"

    id           = Column(Integer, primary_key=True, index=True)
    phase_id     = Column(Integer, ForeignKey("methodology_phases.id"), nullable=False)
    name         = Column(String(255), nullable=False)
    type         = Column(Enum(EcmType), nullable=False)
    description  = Column(Text)
    is_mandatory = Column(Boolean, default=True, nullable=False)

    phase       = relationship("MethodologyPhase", back_populates="ecm_defs")
    activity_ecms = relationship("ActivityEcm", back_populates="ecm_def")


# ─────────────────────────────────────────────
# C. PROYECTO Y CRONOGRAMA
# ─────────────────────────────────────────────

class Project(Base):
    __tablename__ = "projects"

    id                  = Column(Integer, primary_key=True, index=True)
    name                = Column(String(255), nullable=False)
    description         = Column(Text)
    methodology_id      = Column(Integer, ForeignKey("methodologies.id"), nullable=True)
    client_id           = Column(Integer, ForeignKey("clients.id"), nullable=True)
    dev_team_id         = Column(Integer, ForeignKey("dev_teams.id"), nullable=True)
    state               = Column(Enum(ProjectState), default=ProjectState.ACTIVE, nullable=False)
    start_date          = Column(Date)
    estimated_end_date  = Column(Date)
    created_at          = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at          = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    methodology = relationship("Methodology", back_populates="projects")
    client      = relationship("Client", back_populates="projects")
    dev_team    = relationship("DevTeam", back_populates="projects")
    members     = relationship("ProjectMember", back_populates="project",
                               cascade="all, delete-orphan")
    activities  = relationship("ScheduleActivity", back_populates="project",
                               cascade="all, delete-orphan")
    tickets     = relationship("Ticket", back_populates="project")


class ProjectMember(Base):
    """Mapa usuario <-> proyecto con su rol específico en ese proyecto."""
    __tablename__ = "project_members"
    __table_args__ = (UniqueConstraint("project_id", "user_id"),)

    id          = Column(Integer, primary_key=True, index=True)
    project_id  = Column(Integer, ForeignKey("projects.id"), nullable=False)
    user_id     = Column(Integer, ForeignKey("users.id"), nullable=False)
    role        = Column(Enum(ProjectRole), nullable=False)
    assigned_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    project = relationship("Project", back_populates="members")
    user    = relationship("User", back_populates="memberships")


class ScheduleActivity(Base):
    """
    Actividad del Cronograma de un Proyecto.
    Vinculada a una Fase metodológica específica.
    """
    __tablename__ = "schedule_activities"

    id                 = Column(Integer, primary_key=True, index=True)
    project_id         = Column(Integer, ForeignKey("projects.id"), nullable=False)
    phase_id           = Column(Integer, ForeignKey("methodology_phases.id"), nullable=True)
    name               = Column(String(255), nullable=False)
    description        = Column(Text)
    start_date         = Column(Date)
    end_date           = Column(Date)
    estimated_hours    = Column(Float, default=0)
    progress_percentage= Column(Float, default=0)   # 0.0 a 100.0
    assigned_user_id   = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at         = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at         = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    project       = relationship("Project", back_populates="activities")
    phase         = relationship("MethodologyPhase", back_populates="activities")
    assigned_user = relationship("User", foreign_keys=[assigned_user_id])
    ecms          = relationship("ActivityEcm", back_populates="activity",
                                 cascade="all, delete-orphan")
    progress_reports = relationship("ProgressReport", back_populates="activity")


class ActivityEcm(Base):
    """
    ECM Real de una Actividad (instancia del ECM de la metodología).
    Ej: El "Código Fuente" de la Actividad "Desarrollo del Módulo Login".
    Este es el objeto al que se vinculan los Tickets de Cambio.
    """
    __tablename__ = "activity_ecms"

    id          = Column(Integer, primary_key=True, index=True)
    activity_id = Column(Integer, ForeignKey("schedule_activities.id"), nullable=False)
    ecm_def_id  = Column(Integer, ForeignKey("methodology_ecm_defs.id"), nullable=True)
    name        = Column(String(255), nullable=False)
    type        = Column(Enum(EcmType), nullable=False)
    status      = Column(Enum(EcmStatus), default=EcmStatus.PENDING, nullable=False)
    file_url    = Column(String(1000))          # Link a repositorio / doc
    version     = Column(String(50))            # v1.0, v1.1...
    notes       = Column(Text)
    updated_at  = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    activity = relationship("ScheduleActivity", back_populates="ecms")
    ecm_def  = relationship("MethodologyEcmDef", back_populates="activity_ecms")
    tickets  = relationship("Ticket", back_populates="activity_ecm")


class ProgressReport(Base):
    """Registro histórico de avances por actividad — trazabilidad de progreso."""
    __tablename__ = "progress_reports"

    id                  = Column(Integer, primary_key=True, index=True)
    activity_id         = Column(Integer, ForeignKey("schedule_activities.id"), nullable=False)
    reporter_id         = Column(Integer, ForeignKey("users.id"), nullable=False)
    reported_percentage = Column(Float, nullable=False)
    comment             = Column(Text)
    timestamp           = Column(DateTime, default=datetime.utcnow, nullable=False)

    activity = relationship("ScheduleActivity", back_populates="progress_reports")
    reporter = relationship("User")


# ─────────────────────────────────────────────
# D. SOLICITUDES DE CAMBIO (WORKFLOW SCM)
# ─────────────────────────────────────────────

class Ticket(Base):
    """
    Solicitud de Cambio SCM.
    Vinculada obligatoriamente a un ActivityEcm (entregable del cronograma).
    """
    __tablename__ = "tickets"

    id              = Column(Integer, primary_key=True, index=True)
    project_id      = Column(Integer, ForeignKey("projects.id"), nullable=False)
    requester_id    = Column(Integer, ForeignKey("users.id"), nullable=False)
    activity_ecm_id = Column(Integer, ForeignKey("activity_ecms.id"), nullable=True)
    title           = Column(String(500), nullable=False)
    description     = Column(Text, nullable=False)
    justification   = Column(Text)
    change_type     = Column(Enum(TicketChangeType), default=TicketChangeType.MEJORA, nullable=False)
    state           = Column(Enum(TicketState), default=TicketState.DRAFT, nullable=False)
    priority        = Column(Enum(TicketPriority), default=TicketPriority.NORMAL, nullable=False)
    created_at      = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at      = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    project      = relationship("Project", back_populates="tickets")
    requester    = relationship("User", foreign_keys=[requester_id])
    activity_ecm = relationship("ActivityEcm", back_populates="tickets")
    impact       = relationship("TicketImpactAnalysis", back_populates="ticket",
                                uselist=False, cascade="all, delete-orphan")
    assignments  = relationship("TicketAssignment", back_populates="ticket",
                                cascade="all, delete-orphan")
    dev_evidences= relationship("TicketDevEvidence", back_populates="ticket",
                                cascade="all, delete-orphan")
    qa_observations= relationship("TicketQaObservation", back_populates="ticket",
                                  cascade="all, delete-orphan")
    audit_logs   = relationship("TicketAuditLog", back_populates="ticket",
                                cascade="all, delete-orphan")


class TicketImpactAnalysis(Base):
    """Análisis de impacto técnico — emitido por el Líder Técnico."""
    __tablename__ = "ticket_impact_analysis"

    id              = Column(Integer, primary_key=True, index=True)
    ticket_id       = Column(Integer, ForeignKey("tickets.id"), nullable=False, unique=True)
    tech_lead_id    = Column(Integer, ForeignKey("users.id"), nullable=False)
    estimated_hours = Column(Float)
    estimated_cost  = Column(String(100))
    cost_center     = Column(String(100))    # Imputación de costo / centro de costo
    technical_risks = Column(Text)
    affected_modules= Column(Text)           # Módulos del sistema impactados
    tags            = Column(String(255))    # Etiquetas separadas por comas
    submitted_at    = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at      = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    ticket    = relationship("Ticket", back_populates="impact")
    tech_lead = relationship("User")


class TicketAssignment(Base):
    """Desarrolladores asignados a un ticket específico."""
    __tablename__ = "ticket_assignments"

    id          = Column(Integer, primary_key=True, index=True)
    ticket_id   = Column(Integer, ForeignKey("tickets.id"), nullable=False)
    user_id     = Column(Integer, ForeignKey("users.id"), nullable=False)
    assigned_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    ticket = relationship("Ticket", back_populates="assignments")
    user   = relationship("User")


class TicketDevEvidence(Base):
    """Evidencias de desarrollo (rama Git / PR) — subidas por el DEV."""
    __tablename__ = "ticket_dev_evidences"

    id               = Column(Integer, primary_key=True, index=True)
    ticket_id        = Column(Integer, ForeignKey("tickets.id"), nullable=False)
    dev_id           = Column(Integer, ForeignKey("users.id"), nullable=False)
    git_branch_url   = Column(String(1000))
    pull_request_url = Column(String(1000))
    notes            = Column(Text)
    submitted_at     = Column(DateTime, default=datetime.utcnow, nullable=False)

    ticket = relationship("Ticket", back_populates="dev_evidences")
    dev    = relationship("User")


class TicketQaObservation(Base):
    """Observaciones de QA sobre un ticket — formales y trazables."""
    __tablename__ = "ticket_qa_observations"

    id               = Column(Integer, primary_key=True, index=True)
    ticket_id        = Column(Integer, ForeignKey("tickets.id"), nullable=False)
    qa_id            = Column(Integer, ForeignKey("users.id"), nullable=False)
    observation_text = Column(Text, nullable=False)
    status           = Column(Enum(QaObservationStatus), default=QaObservationStatus.OPEN)
    created_at       = Column(DateTime, default=datetime.utcnow, nullable=False)
    resolved_at      = Column(DateTime)

    ticket = relationship("Ticket", back_populates="qa_observations")
    qa     = relationship("User")


class TicketAuditLog(Base):
    """Historial de estados del ticket: quién, cuándo, qué estado anterior/nuevo y comentario."""
    __tablename__ = "ticket_audit_logs"

    id          = Column(Integer, primary_key=True, index=True)
    ticket_id   = Column(Integer, ForeignKey("tickets.id"), nullable=False)
    actor_id    = Column(Integer, ForeignKey("users.id"), nullable=False)
    action      = Column(Enum(AuditAction), nullable=False)
    from_state  = Column(Enum(TicketState))
    to_state    = Column(Enum(TicketState))
    comment     = Column(Text)
    timestamp   = Column(DateTime, default=datetime.utcnow, nullable=False)

    ticket = relationship("Ticket", back_populates="audit_logs")
    actor  = relationship("User")

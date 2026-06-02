"""
init_db.py — Crea todas las tablas y siembra datos iniciales.
Ejecutado en el evento startup de FastAPI.
"""
from sqlalchemy.orm import Session
from app.db import models
from app.db.session import engine
from app.core.security import hash_password


def create_tables():
    models.Base.metadata.create_all(bind=engine)
    print("[init_db] Tablas creadas correctamente.")


def seed_initial_data(db: Session):
    # ── Admin ─────────────────────────────────────────
    if not db.query(models.User).filter_by(email="admin@gestion.local").first():
        admin = models.User(
            email="admin@gestion.local",
            full_name="Administrador del Sistema",
            password_hash=hash_password("Admin123!"),
            is_sysadmin=True,
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print("[init_db] Usuario admin creado: admin@gestion.local / Admin123!")

    # ── Metodología base: RUP ─────────────────────────
    if not db.query(models.Methodology).filter_by(name="RUP").first():
        rup = models.Methodology(name="RUP", description="Rational Unified Process")
        db.add(rup)
        db.flush()

        stages_data = [
            ("Iniciación", [("Concepción", [
                ("Documento de Visión", "DOCUMENT"),
                ("Diagrama de Casos de Uso", "DIAGRAM"),
            ])]),
            ("Elaboración", [("Arquitectura", [
                ("Documento de Arquitectura de Software (SAD)", "DOCUMENT"),
                ("Diagrama de Clases", "DIAGRAM"),
                ("Diagrama de Secuencia", "DIAGRAM"),
            ])]),
            ("Construcción", [("Desarrollo", [
                ("Código Fuente", "CODE"),
                ("Plan de Pruebas Unitarias", "TEST"),
                ("Manual de Instalación", "DOCUMENT"),
            ])]),
            ("Transición", [("Estabilización", [
                ("Manual de Usuario", "DOCUMENT"),
                ("Informe de Pruebas de Aceptación (UAT)", "TEST"),
            ])]),
        ]

        for s_idx, (stage_name, phases) in enumerate(stages_data):
            stage = models.MethodologyStage(
                methodology_id=rup.id, name=stage_name, order_index=s_idx
            )
            db.add(stage)
            db.flush()
            for p_idx, (phase_name, ecms) in enumerate(phases):
                phase = models.MethodologyPhase(
                    stage_id=stage.id, name=phase_name, order_index=p_idx
                )
                db.add(phase)
                db.flush()
                for ecm_name, ecm_type in ecms:
                    db.add(models.MethodologyEcmDef(
                        phase_id=phase.id,
                        name=ecm_name,
                        type=ecm_type,
                        is_mandatory=True,
                    ))

        db.commit()
        print("[init_db] Metodología RUP creada con etapas, fases y ECMs.")

    # ── Metodología base: Scrum ───────────────────────
    if not db.query(models.Methodology).filter_by(name="Scrum").first():
        scrum = models.Methodology(name="Scrum", description="Framework ágil Scrum")
        db.add(scrum)
        db.flush()

        scrum_stages = [
            ("Planificación", [("Product Backlog", [
                ("Historia de Usuario / Backlog Item", "DOCUMENT"),
            ])]),
            ("Sprints", [("Sprint Execution", [
                ("Código Fuente del Sprint", "CODE"),
                ("Pruebas del Sprint", "TEST"),
                ("Revisión del Sprint (Sprint Review)", "DOCUMENT"),
            ])]),
            ("Cierre", [("Entrega Final", [
                ("Retrospectiva Final", "DOCUMENT"),
                ("Manual de Usuario Final", "DOCUMENT"),
            ])]),
        ]

        for s_idx, (stage_name, phases) in enumerate(scrum_stages):
            stage = models.MethodologyStage(
                methodology_id=scrum.id, name=stage_name, order_index=s_idx
            )
            db.add(stage)
            db.flush()
            for p_idx, (phase_name, ecms) in enumerate(phases):
                phase = models.MethodologyPhase(
                    stage_id=stage.id, name=phase_name, order_index=p_idx
                )
                db.add(phase)
                db.flush()
                for ecm_name, ecm_type in ecms:
                    db.add(models.MethodologyEcmDef(
                        phase_id=phase.id,
                        name=ecm_name,
                        type=ecm_type,
                        is_mandatory=True,
                    ))

        db.commit()
        print("[init_db] Metodología Scrum creada.")

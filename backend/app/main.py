from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from app.db.session import engine, SessionLocal
from app.db.init_db import create_tables, seed_initial_data
from app.routers import auth, admin, methodologies, projects, tickets

app = FastAPI(
    title="SCM — Sistema de Gestión de Cambios",
    version="2.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    create_tables()
    db: Session = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()


app.include_router(auth.router, prefix="/api")
app.include_router(admin.router, prefix="/api")
app.include_router(methodologies.router, prefix="/api")
app.include_router(projects.router, prefix="/api")
app.include_router(tickets.router, prefix="/api")
app.include_router(tickets.tasks_router, prefix="/api")


@app.get("/health")
def health():
    return {"status": "ok", "version": "2.0.0"}

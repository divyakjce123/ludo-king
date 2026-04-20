"""
app/database.py — SQLAlchemy Engine and Session Factory
=======================================================
Provides:
  - `engine`         — database connection engine
  - `SessionLocal`   — callable that returns a new DB session
  - `Base`           — declarative base for all ORM models
  - `get_db()`       — FastAPI dependency that yields a session
                       and closes it when the request finishes
"""

from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

from app.config import settings


# ── Engine ─────────────────────────────────────────────────────────────────
# SQLite needs `check_same_thread=False` because FastAPI may run handlers
# on different threads.  For PostgreSQL, remove that argument.
connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    echo=settings.DEBUG,      # Logs all SQL queries when DEBUG=True
)

# ── Session factory ────────────────────────────────────────────────────────
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

# ── ORM base ───────────────────────────────────────────────────────────────
Base = declarative_base()


# ── FastAPI dependency ─────────────────────────────────────────────────────
def get_db():
    """
    Yields a SQLAlchemy session.
    Always closes the session after the request — even if an exception
    is raised — because of the try/finally pattern.

    Usage in a route:
        from app.database import get_db
        from sqlalchemy.orm import Session

        @router.get("/example")
        def example(db: Session = Depends(get_db)):
            ...
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

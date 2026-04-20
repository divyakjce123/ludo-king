"""
Ludo AI Project — FastAPI Application Entry Point
=================================================
Initialises the FastAPI app, registers all routers, mounts
WebSocket endpoints, configures CORS and rate limiting, and
starts the SQLAlchemy database engine.

Architecture:
  Client → Nginx → FastAPI (HTTP + WS) → Services → DB / Redis
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from app.database import engine, Base
from app.routes import auth, game, leaderboard
from app.websocket.game_socket import router as ws_router
from app.config import settings


# ── Rate-limiter (per IP) ──────────────────────────────────────────────────
limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Runs once at startup: creates all SQLAlchemy tables if they
    do not already exist. In production, use Alembic migrations instead.
    """
    Base.metadata.create_all(bind=engine)
    print("✅  Database tables ensured.")
    yield
    print("🛑  Application shutting down.")


# ── FastAPI instance ───────────────────────────────────────────────────────
app = FastAPI(
    title="Ludo AI — Backend API",
    description="Real-time Ludo game with Minimax AI, multiplayer WebSockets, and leaderboard.",
    version="1.0.0",
    lifespan=lifespan,
)

# Attach the rate-limiter state and its exception handler
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


# ── CORS ───────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,   # e.g. ["http://localhost:3000"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── HTTP Routers ───────────────────────────────────────────────────────────
app.include_router(auth.router,        prefix="/api/auth",        tags=["Auth"])
app.include_router(game.router,        prefix="/api/game",        tags=["Game"])
app.include_router(leaderboard.router, prefix="/api/leaderboard", tags=["Leaderboard"])

# ── WebSocket Router ───────────────────────────────────────────────────────
app.include_router(ws_router)          # ws://<host>/ws/game/{room_id}


@app.get("/", tags=["Health"])
async def root():
    return {"status": "ok", "message": "Ludo AI API is running 🎲"}


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "healthy", "version": "1.0.0"}
